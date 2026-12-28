using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Complaints.Domain;
using Complaints.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;

namespace Complaints.Tests;

// SQLite cannot order DateTimeOffset directly. Store UTC ticks in the test database.
public sealed class SqliteTestModelCustomizer(ModelCustomizerDependencies dependencies) : ModelCustomizer(dependencies)
{
    public override void Customize(ModelBuilder modelBuilder, DbContext context)
    {
        base.Customize(modelBuilder, context);
        var converter = new ValueConverter<DateTimeOffset, long>(v => v.UtcTicks, v => new DateTimeOffset(v, TimeSpan.Zero));
        foreach (var property in modelBuilder.Model.GetEntityTypes().SelectMany(e => e.GetProperties())
                     .Where(p => p.ClrType == typeof(DateTimeOffset) || p.ClrType == typeof(DateTimeOffset?)))
            property.SetValueConverter(converter);
    }
}

public sealed class ApiFixture : WebApplicationFactory<Program>
{
    private readonly string connectionString = $"Data Source=complaints-{Guid.NewGuid():N};Mode=Memory;Cache=Shared";
    private readonly SqliteConnection keeper;
    private readonly string? originalConnection = Environment.GetEnvironmentVariable("ConnectionStrings__Default");
    private readonly string? originalReader0 = Environment.GetEnvironmentVariable("Sensitive__ReaderIds__0");
    private readonly string? originalReader1 = Environment.GetEnvironmentVariable("Sensitive__ReaderIds__1");
    private readonly string? originalScanner = Environment.GetEnvironmentVariable("Files__ScannerHost");
    public Guid ComplaintId { get; private set; }
    public Guid OtherComplaintId { get; private set; }
    public Guid InstitutionId { get; private set; }
    public Guid SensitiveId { get; private set; }
    public Guid PlatformId { get; } = Guid.NewGuid();
    public Guid PlatformDeputyId { get; } = Guid.NewGuid();
    public Guid BranchOwnerId { get; private set; }
    public Guid BranchDeputyId { get; private set; }
    public Guid OtherAttachmentId { get; private set; }
    public Guid CentralComplaintId { get; private set; }
    public string StudentToken { get; private set; } = "";
    public string StaffToken { get; private set; } = "";
    public string PlatformToken { get; private set; } = "";
    public string SensitiveStudentToken { get; private set; } = "";
    public string DisabledStaffToken { get; private set; } = "";
    public string IdleStudentToken { get; private set; } = "";
    public string CentralToken { get; private set; } = "";
    public string CentralStudentToken { get; private set; } = "";

    public ApiFixture()
    {
        // Minimal hosting reads the connection string before factory configuration callbacks run.
        Environment.SetEnvironmentVariable("ConnectionStrings__Default", "Host=localhost;Database=unused");
        Environment.SetEnvironmentVariable("Sensitive__ReaderIds__0", PlatformId.ToString());
        Environment.SetEnvironmentVariable("Sensitive__ReaderIds__1", PlatformDeputyId.ToString());
        Environment.SetEnvironmentVariable("Files__ScannerHost", "");
        keeper = new SqliteConnection(connectionString);
        keeper.Open();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(
            new Dictionary<string, string?> { ["ConnectionStrings:Default"] = "Host=localhost;Database=unused" }));
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<ComplaintsDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<ComplaintsDbContext>>();
            services.RemoveAll<ComplaintsDbContext>();
            services.AddDbContext<ComplaintsDbContext>(options => options.UseSqlite(connectionString)
                .ReplaceService<IModelCustomizer, SqliteTestModelCustomizer>());
        });
    }

    public void Seed()
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ComplaintsDbContext>();
        db.Database.EnsureCreated();
        if (db.Complaints.Any()) return;
        var branch = new Branch { Name = "Branch A" };
        var otherBranch = new Branch { Name = "Branch B" };
        var institution = new Institution { Name = "College", University = "University", BranchId = branch.Id };
        InstitutionId = institution.Id;
        var staff = new StaffUser { Username = "branch-a", Role = Role.Branch, BranchId = branch.Id, IsActive = true };
        var branchDeputy = new StaffUser { Username = "branch-b", Role = Role.Branch, BranchId = branch.Id, IsActive = true };
        var platform = new StaffUser { Id = PlatformId, Username = "platform-a", Role = Role.Platform, IsActive = true };
        var deputy = new StaffUser { Id = PlatformDeputyId, Username = "platform-b", Role = Role.Platform, IsActive = true };
        var disabled = new StaffUser { Username = "disabled", Role = Role.Platform, IsActive = false };
        var central = new StaffUser { Username = "central", Role = Role.Central, IsActive = true };
        var complaint = new Complaint
        {
            TrackingNumber = "ABCD-2345", SecretCodeHash = SecretHasher.Hash("482971"),
            InstitutionId = institution.Id, BranchId = branch.Id, Status = Status.Branch,
            Title = "Student complaint", Description = "Description of the complaint.",
            Name = "Private name", Phone = "0790000000"
        };
        var other = new Complaint
        {
            TrackingNumber = "EFGH-6789", SecretCodeHash = SecretHasher.Hash("594827"),
            InstitutionId = institution.Id, BranchId = otherBranch.Id, Status = Status.Branch,
            Title = "Other complaint", Description = "Other private complaint."
        };
        var sensitive = new Complaint
        {
            TrackingNumber = "JKLM-2345", SecretCodeHash = SecretHasher.Hash("594827"),
            InstitutionId = institution.Id, Status = Status.Review, Category = Category.Rights, CategoryApproved = true,
            Sensitive = true, SensitiveAccessIds = [platform.Id, deputy.Id], OwnerId = platform.Id, DeputyId = deputy.Id
        };
        var centralComplaint = new Complaint
        {
            TrackingNumber = "NPQR-5678", SecretCodeHash = SecretHasher.Hash("482971"),
            InstitutionId = institution.Id, Status = Status.Central, IsEscalated = true,
            CategoryApproved = true, LegalAnswer = "Legal assessment", Title = "Student identifying title",
            Description = "Private identifying description", Name = "Student identity"
        };
        CentralComplaintId = centralComplaint.Id;
        StudentToken = SecretHasher.NewToken();
        StaffToken = SecretHasher.NewToken();
        PlatformToken = SecretHasher.NewToken();
        SensitiveStudentToken = SecretHasher.NewToken();
        DisabledStaffToken = SecretHasher.NewToken();
        IdleStudentToken = SecretHasher.NewToken();
        CentralToken = SecretHasher.NewToken();
        CentralStudentToken = SecretHasher.NewToken();
        SensitiveId = sensitive.Id;
        BranchOwnerId = staff.Id;
        BranchDeputyId = branchDeputy.Id;
        ComplaintId = complaint.Id;
        OtherComplaintId = other.Id;
        db.AddRange(branch, otherBranch, institution, staff, branchDeputy, platform, deputy, disabled, central, complaint, other, sensitive, centralComplaint);
        var attachment = new Attachment { ComplaintId = other.Id, OriginalName = "document.pdf", ContentType = "application/pdf", Length = 12 };
        OtherAttachmentId = attachment.Id;
        db.Attachments.Add(attachment);
        db.Messages.Add(new Message { ComplaintId = complaint.Id, Body = "Private staff note", IsInternal = true, AuthorId = staff.Id });
        db.Messages.Add(new Message { ComplaintId = complaint.Id, Body = "Visible response", AuthorId = staff.Id });
        db.AccessSessions.AddRange(
            new AccessSession { TokenHash = SecretHasher.TokenHash(StudentToken), ComplaintId = complaint.Id, ExpiresAt = DateTimeOffset.UtcNow.AddHours(1) },
            new AccessSession { TokenHash = SecretHasher.TokenHash(StaffToken), StaffUserId = staff.Id, ExpiresAt = DateTimeOffset.UtcNow.AddHours(1) },
            new AccessSession { TokenHash = SecretHasher.TokenHash(PlatformToken), StaffUserId = platform.Id, ExpiresAt = DateTimeOffset.UtcNow.AddHours(1) },
            new AccessSession { TokenHash = SecretHasher.TokenHash(SensitiveStudentToken), ComplaintId = sensitive.Id, ExpiresAt = DateTimeOffset.UtcNow.AddHours(1) },
            new AccessSession { TokenHash = SecretHasher.TokenHash(DisabledStaffToken), StaffUserId = disabled.Id, ExpiresAt = DateTimeOffset.UtcNow.AddHours(1) },
            new AccessSession { TokenHash = SecretHasher.TokenHash(CentralToken), StaffUserId = central.Id, ExpiresAt = DateTimeOffset.UtcNow.AddHours(1) },
            new AccessSession { TokenHash = SecretHasher.TokenHash(CentralStudentToken), ComplaintId = centralComplaint.Id, ExpiresAt = DateTimeOffset.UtcNow.AddHours(1) },
            new AccessSession { TokenHash = SecretHasher.TokenHash(IdleStudentToken), ComplaintId = complaint.Id,
                LastSeenAt = DateTimeOffset.UtcNow.AddMinutes(-16), ExpiresAt = DateTimeOffset.UtcNow.AddHours(1) });
        db.SaveChanges();
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            keeper.Dispose();
            Environment.SetEnvironmentVariable("ConnectionStrings__Default", originalConnection);
            Environment.SetEnvironmentVariable("Sensitive__ReaderIds__0", originalReader0);
            Environment.SetEnvironmentVariable("Sensitive__ReaderIds__1", originalReader1);
            Environment.SetEnvironmentVariable("Files__ScannerHost", originalScanner);
        }
    }
}

public class ApiBoundaryTests : IClassFixture<ApiFixture>
{
    private readonly ApiFixture fixture;
    public ApiBoundaryTests(ApiFixture fixture)
    {
        this.fixture = fixture;
        fixture.Seed();
    }

    private HttpClient Client(string? token = null)
    {
        var client = fixture.CreateClient();
        if (token is not null) client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    [Fact]
    public async Task CaseSearchEnforcesScopeAndReturnsOnlyListFields()
    {
        const string path = "/api/staff/complaints/search";
        using var student = Client(fixture.StudentToken);
        Assert.Equal(HttpStatusCode.Unauthorized, (await student.PostAsJsonAsync(path, new { })).StatusCode);
        using var branch = Client(fixture.StaffToken);
        var response = await branch.PostAsJsonAsync(path, new { pageSize = 100 });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<JsonElement>();
        var items = result.GetProperty("items").EnumerateArray().ToArray();
        Assert.Contains(items, item => item.GetProperty("id").GetGuid() == fixture.ComplaintId);
        Assert.DoesNotContain(items, item => item.GetProperty("id").GetGuid() == fixture.OtherComplaintId || item.GetProperty("id").GetGuid() == fixture.SensitiveId);
        Assert.All(items, item =>
        {
            foreach (var field in new[] { "name", "phone", "description", "secretCodeHash", "sensitiveAccessIds" })
                Assert.False(item.TryGetProperty(field, out _));
        });
        var hidden = await branch.PostAsJsonAsync(path, new { q = "EFGH-6789" });
        var hiddenResult = await hidden.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(0, hiddenResult.GetProperty("total").GetInt32());
        Assert.Equal(0, hiddenResult.GetProperty("counts").GetProperty("all").GetInt32());
    }

    [Fact]
    public async Task CaseSearchFiltersAcrossPagesAndCountsMatchingStatuses()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ComplaintsDbContext>();
        var marker = "Search marker " + Guid.NewGuid();
        var closed = new Complaint { InstitutionId = fixture.InstitutionId, TrackingNumber = SecretHasher.NewTrackingCode(), Title = marker + " closed", Status = Status.Closed, UpdatedAt = DateTimeOffset.UtcNow.AddDays(-2) };
        var waiting = new Complaint { InstitutionId = fixture.InstitutionId, TrackingNumber = SecretHasher.NewTrackingCode(), Title = marker + " waiting", Status = Status.Info, UpdatedAt = DateTimeOffset.UtcNow.AddDays(-1) };
        db.Complaints.AddRange(closed, waiting);
        await db.SaveChangesAsync();
        try
        {
            using var platform = Client(fixture.PlatformToken);
            const string path = "/api/staff/complaints/search";
            var first = await platform.PostAsJsonAsync(path, new { q = marker, pageSize = 1 });
            var firstResult = await first.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(2, firstResult.GetProperty("total").GetInt32());
            Assert.Equal(waiting.Id, firstResult.GetProperty("items")[0].GetProperty("id").GetGuid());
            var counts = firstResult.GetProperty("counts");
            Assert.Equal(1, counts.GetProperty("active").GetInt32());
            Assert.Equal(1, counts.GetProperty("waiting").GetInt32());
            Assert.Equal(1, counts.GetProperty("closed").GetInt32());
            var second = await platform.PostAsJsonAsync(path, new { q = marker, pageSize = 1, page = 2 });
            Assert.Equal(closed.Id, (await second.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("items")[0].GetProperty("id").GetGuid());
            var exact = await platform.PostAsJsonAsync(path, new { q = closed.TrackingNumber.ToLowerInvariant(), bucket = "closed", category = "Academic", institutionId = fixture.InstitutionId });
            Assert.Equal(closed.Id, (await exact.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("items")[0].GetProperty("id").GetGuid());
            var absent = await platform.PostAsJsonAsync(path, new { q = marker, institutionId = Guid.NewGuid() });
            Assert.Equal(0, (await absent.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("total").GetInt32());
        }
        finally { db.Complaints.RemoveRange(closed, waiting); await db.SaveChangesAsync(); }
    }

    [Fact]
    public async Task CaseSearchRejectsInvalidFilters()
    {
        using var platform = Client(fixture.PlatformToken);
        foreach (var input in new object[] { new { q = new string('x', 121) }, new { page = 0 }, new { pageSize = 101 }, new { category = "1" }, new { category = "unknown" }, new { bucket = "unknown" } })
            Assert.Equal(HttpStatusCode.BadRequest, (await platform.PostAsJsonAsync("/api/staff/complaints/search", input)).StatusCode);
    }

    [Fact]
    public async Task DirectoryIncludesOnlyActiveStaffAndAssignmentFields()
    {
        const string path = "/api/staff/directory";
        using var student = Client(fixture.StudentToken);
        Assert.Equal(HttpStatusCode.Unauthorized, (await student.GetAsync(path)).StatusCode);
        foreach (var token in new[] { fixture.StaffToken, fixture.PlatformToken, fixture.CentralToken })
        {
            using var staff = Client(token);
            var users = await staff.GetFromJsonAsync<JsonElement[]>(path);
            Assert.NotNull(users);
            Assert.Contains(users, user => user.GetProperty("id").GetGuid() == fixture.BranchOwnerId);
            Assert.DoesNotContain(users, user => user.GetProperty("username").GetString() == "disabled");
            Assert.All(users, user =>
            {
                Assert.True(user.GetProperty("isActive").GetBoolean());
                Assert.Equal(new[] { "branchId", "id", "isActive", "role", "username" },
                    user.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal).ToArray());
            });
        }
    }

    [Fact]
    public async Task GuideDraftsAreVisibleOnlyToPlatformEditors()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ComplaintsDbContext>();
        var draft = new GuideArticle { Language = "fr", Title = "Unpublished", Body = "Draft body" };
        var published = new GuideArticle { Language = "fr", Title = "Published", Body = "Live body", Published = true };
        db.GuideArticles.AddRange(draft, published);
        await db.SaveChangesAsync();
        try
        {
            using var platform = Client(fixture.PlatformToken);
            using var branch = Client(fixture.StaffToken);
            using var guest = Client();
            Assert.Equal(HttpStatusCode.Forbidden, (await branch.GetAsync("/api/staff/guide")).StatusCode);
            var articles = await platform.GetFromJsonAsync<JsonElement[]>("/api/staff/guide");
            Assert.Contains(articles!, article => article.GetProperty("id").GetGuid() == draft.Id &&
                !article.GetProperty("published").GetBoolean());
            var live = await guest.GetFromJsonAsync<JsonElement[]>("/api/guide?language=fr");
            Assert.Contains(live!, article => article.GetProperty("id").GetGuid() == published.Id);
            Assert.DoesNotContain(live!, article => article.GetProperty("id").GetGuid() == draft.Id);
        }
        finally
        {
            db.GuideArticles.RemoveRange(draft, published);
            await db.SaveChangesAsync();
        }
    }

    [Fact]
    public async Task StudentCanReadAndReplaceCurrentConsentsWithoutLosingOtherChoices()
    {
        using var sensitive = Client(fixture.SensitiveStudentToken);
        var restricted = await sensitive.GetFromJsonAsync<JsonElement>("/api/student/complaint");
        Assert.True(restricted.GetProperty("sensitive").GetBoolean());
        using var student = Client(fixture.StudentToken);
        var original = await student.GetFromJsonAsync<JsonElement>("/api/student/complaint");
        Assert.False(original.GetProperty("sensitive").GetBoolean());
        try
        {
            foreach (var administration in new[] { true, false })
            {
                var result = await student.PutAsJsonAsync("/api/student/consents", new
                {
                    branch = false, administration, parliament = true, mediator = true
                });
                Assert.Equal(HttpStatusCode.NoContent, result.StatusCode);
                var view = await student.GetFromJsonAsync<JsonElement>("/api/student/complaint");
                var consents = view.GetProperty("consents");
                Assert.Equal(administration, consents.GetProperty("administration").GetBoolean());
                Assert.True(consents.GetProperty("parliament").GetBoolean());
                Assert.True(consents.GetProperty("mediator").GetBoolean());
                Assert.False(consents.GetProperty("branch").GetBoolean());
            }
        }
        finally
        {
            (await student.PutAsJsonAsync("/api/student/consents", original.GetProperty("consents"))).EnsureSuccessStatusCode();
        }
    }

    [Fact]
    public async Task AdvocacyListAndExportRequireVisibilityOfEveryMember()
    {
        using var central = Client(fixture.CentralToken);
        using var guest = Client();
        using var branch = Client(fixture.StaffToken);
        const string path = "/api/staff/advocacy";
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync(path)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await branch.GetAsync(path)).StatusCode);
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ComplaintsDbContext>();
        var file = new AdvocacyFile { Title = "Working title", PublicSummary = "Internal working summary" };
        var member = new AdvocacyComplaint { AdvocacyFileId = file.Id, ComplaintId = fixture.CentralComplaintId };
        var inaccessible = new AdvocacyComplaint { AdvocacyFileId = file.Id, ComplaintId = fixture.SensitiveId };
        db.AddRange(file, member);
        await db.SaveChangesAsync();
        try
        {
            var visible = await central.GetFromJsonAsync<JsonElement[]>(path);
            var row = Assert.Single(visible!, item => item.GetProperty("id").GetGuid() == file.Id);
            Assert.Equal(file.PublicSummary, row.GetProperty("publicSummary").GetString());
            Assert.Equal(fixture.CentralComplaintId, row.GetProperty("complaintIds")[0].GetGuid());
            var export = $"{path}/{file.Id}/export";
            var summary = await central.GetStringAsync(export);
            Assert.DoesNotContain(file.Title, summary);
            Assert.DoesNotContain(file.PublicSummary, summary);
            db.AdvocacyComplaints.Add(inaccessible);
            await db.SaveChangesAsync();
            var filtered = await central.GetFromJsonAsync<JsonElement[]>(path);
            Assert.DoesNotContain(filtered!, item => item.GetProperty("id").GetGuid() == file.Id);
            Assert.Equal(HttpStatusCode.NotFound, (await central.GetAsync(export)).StatusCode);
        }
        finally
        {
            if (db.Entry(inaccessible).State != EntityState.Detached) db.Remove(inaccessible);
            db.RemoveRange(member, file);
            await db.SaveChangesAsync();
        }
    }

    [Fact]
    public async Task StaffEndpointsRejectMissingAndStudentCredentials()
    {
        using var anonymous = Client();
        using var student = Client(fixture.StudentToken);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/staff/complaints")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await student.GetAsync("/api/staff/complaints")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await student.GetAsync($"/api/staff/complaints/{fixture.ComplaintId}")).StatusCode);
    }

    [Fact]
    public async Task DisabledStaffAndIdleStudentSessionsAreRejected()
    {
        using var disabled = Client(fixture.DisabledStaffToken);
        using var idle = Client(fixture.IdleStudentToken);
        Assert.Equal(HttpStatusCode.Unauthorized, (await disabled.GetAsync("/api/staff/complaints")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await idle.GetAsync("/api/student/complaint")).StatusCode);
    }

    [Fact]
    public async Task AttachmentsFailClosedWithoutScannerAndCannotCrossCases()
    {
        using var student = Client(fixture.StudentToken);
        using var staff = Client(fixture.StaffToken);
        using var pdf = new ByteArrayContent("%PDF-1.7\n%%EOF"u8.ToArray());
        pdf.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await student.PostAsync("/api/student/attachments", pdf)).StatusCode);
        var list = await student.GetFromJsonAsync<JsonElement>("/api/student/attachments");
        Assert.Equal(0, list.GetArrayLength());
        Assert.Equal(HttpStatusCode.NotFound, (await student.GetAsync($"/api/student/attachments/{fixture.OtherAttachmentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await staff.GetAsync(
            $"/api/staff/complaints/{fixture.OtherComplaintId}/attachments/{fixture.OtherAttachmentId}")).StatusCode);
    }

    [Fact]
    public async Task StaffCannotReadAnotherBranchAndStaffTokenCannotTrackAsStudent()
    {
        using var staff = Client(fixture.StaffToken);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync($"/api/staff/complaints/{fixture.ComplaintId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await staff.GetAsync($"/api/staff/complaints/{fixture.OtherComplaintId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await staff.GetAsync("/api/student/complaint")).StatusCode);
    }

    [Fact]
    public async Task StudentViewDoesNotExposeInternalNotesOrPrivateCredentials()
    {
        using var student = Client(fixture.StudentToken);
        var response = await student.GetAsync("/api/student/complaint");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadAsStringAsync();
        using var document = JsonDocument.Parse(json);
        Assert.Contains("Visible response", json);
        Assert.DoesNotContain("Private staff note", json);
        Assert.DoesNotContain("Private name", json);
        Assert.DoesNotContain("0790000000", json);
        Assert.DoesNotContain("secretCode", json, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task StaffListExcludesOtherBranchesAndRestrictedSensitiveCases()
    {
        using var staff = Client(fixture.StaffToken);
        var response = await staff.GetAsync("/api/staff/complaints");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadAsStringAsync();
        Assert.Contains("ABCD-2345", json);
        Assert.DoesNotContain("EFGH-6789", json);
        Assert.DoesNotContain("JKLM-2345", json);
    }

    [Fact]
    public async Task BranchCannotCloseAndStaleVersionsAreRejected()
    {
        using var staff = Client(fixture.StaffToken);
        var detail = await staff.GetFromJsonAsync<JsonElement>($"/api/staff/complaints/{fixture.ComplaintId}");
        var version = detail.GetProperty("complaint").GetProperty("version").GetGuid();
        var endpoint = $"/api/staff/complaints/{fixture.ComplaintId}/status";
        var denied = await staff.PostAsJsonAsync(endpoint, new { status = "Closed", message = "Reason", version });
        Assert.Equal(HttpStatusCode.BadRequest, denied.StatusCode);
        var stale = await staff.PostAsJsonAsync(endpoint, new { status = "Review", version = Guid.NewGuid() });
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
    }

    [Fact]
    public async Task TrackingLocksAfterRepeatedWrongCodes()
    {
        using var anonymous = Client();
        for (var i = 0; i < 5; i++)
        {
            var wrong = await anonymous.PostAsJsonAsync("/api/student/sessions", new { trackingNumber = "EFGH-6789", secretCode = "111111" });
            Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        }
        var locked = await anonymous.PostAsJsonAsync("/api/student/sessions", new { trackingNumber = "EFGH-6789", secretCode = "594827" });
        Assert.Equal(HttpStatusCode.Unauthorized, locked.StatusCode);
    }

    [Fact]
    public async Task FilingTrackingAndLogoutUseSeparateCredentials()
    {
        using var anonymous = Client();
        var filing = await anonymous.PostAsJsonAsync("/api/student/complaints", new
        {
            category = "Academic", institutionId = fixture.InstitutionId, title = "New complaint",
            description = "A detailed explanation of the complaint.", secretCode = "482971", confirmSecretCode = "482971"
        });
        Assert.Equal(HttpStatusCode.Created, filing.StatusCode);
        var receipt = await filing.Content.ReadFromJsonAsync<JsonElement>();
        var number = receipt.GetProperty("trackingNumber").GetString();
        Assert.False(receipt.GetProperty("recoveryAvailable").GetBoolean());
        var login = await anonymous.PostAsJsonAsync("/api/student/sessions", new { trackingNumber = number, secretCode = "482971" });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var session = await login.Content.ReadFromJsonAsync<JsonElement>();
        using var student = Client(session.GetProperty("token").GetString());
        Assert.Equal(HttpStatusCode.OK, (await student.GetAsync("/api/student/complaint")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await student.GetAsync("/api/staff/complaints")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await student.PostAsync("/api/sessions/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await student.GetAsync("/api/student/complaint")).StatusCode);
    }

    [Fact]
    public async Task SensitiveReferralRequiresConsentAndPlatformReader()
    {
        using var platform = Client(fixture.PlatformToken);
        using var student = Client(fixture.SensitiveStudentToken);
        using var branch = Client(fixture.StaffToken);
        var detailUrl = $"/api/staff/complaints/{fixture.SensitiveId}";
        var statusUrl = detailUrl + "/status";
        async Task<Guid> Version() => (await platform.GetFromJsonAsync<JsonElement>(detailUrl))
            .GetProperty("complaint").GetProperty("version").GetGuid();
        object Referral(Guid version, Guid[] readers) => new
        {
            status = "Branch", version, ownerId = fixture.BranchOwnerId,
            deputyId = fixture.BranchDeputyId, sensitiveReaderIds = readers
        };
        var readers = new[] { fixture.BranchOwnerId, fixture.BranchDeputyId, fixture.PlatformId };
        Assert.Equal(HttpStatusCode.BadRequest, (await platform.PostAsJsonAsync(statusUrl, Referral(await Version(), readers))).StatusCode);
        var consent = await student.PutAsJsonAsync("/api/student/consents", new
        {
            branch = true, administration = false, parliament = false, mediator = false
        });
        Assert.Equal(HttpStatusCode.NoContent, consent.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await platform.PostAsJsonAsync(statusUrl,
            Referral(await Version(), [fixture.BranchOwnerId, fixture.BranchDeputyId]))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await platform.PostAsJsonAsync(statusUrl, Referral(await Version(), readers))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await branch.GetAsync(detailUrl)).StatusCode);
        var revoked = await student.PutAsJsonAsync("/api/student/consents", new
        {
            branch = false, administration = false, parliament = false, mediator = false
        });
        Assert.Equal(HttpStatusCode.NoContent, revoked.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await branch.GetAsync(detailUrl)).StatusCode);
        var detail = await platform.GetFromJsonAsync<JsonElement>(detailUrl);
        Assert.Equal("Review", detail.GetProperty("complaint").GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, detail.GetProperty("complaint").GetProperty("branchId").ValueKind);
    }

    [Fact]
    public async Task CorrespondenceRequiresConsentAndAdvocacyExportOmitsIdentity()
    {
        using var central = Client(fixture.CentralToken);
        using var student = Client(fixture.CentralStudentToken);
        var correspondence = $"/api/staff/complaints/{fixture.CentralComplaintId}/correspondence";
        var letter = new
        {
            recipient = "Administration", body = "Request for follow-up", destination = "Administration",
            deadline = DateTimeOffset.UtcNow.AddDays(10), shareIdentity = true, shareDocuments = false
        };
        Assert.Equal(HttpStatusCode.BadRequest, (await central.PostAsJsonAsync(correspondence, letter)).StatusCode);
        var consent = await student.PutAsJsonAsync("/api/student/consents", new
        {
            branch = false, administration = true, parliament = false, mediator = false
        });
        Assert.Equal(HttpStatusCode.NoContent, consent.StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await central.PostAsJsonAsync(correspondence, letter)).StatusCode);
        var created = await central.PostAsJsonAsync("/api/staff/advocacy", new
        {
            title = "Student identifying title", publicSummary = "Private identifying summary",
            complaintIds = new[] { fixture.CentralComplaintId }
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var file = await created.Content.ReadFromJsonAsync<JsonElement>();
        var exported = await central.GetAsync($"/api/staff/advocacy/{file.GetProperty("id").GetGuid()}/export");
        Assert.Equal(HttpStatusCode.OK, exported.StatusCode);
        var json = await exported.Content.ReadAsStringAsync();
        Assert.DoesNotContain("Student identifying title", json);
        Assert.DoesNotContain("Private identifying", json);
        Assert.DoesNotContain("Student identity", json);
        Assert.DoesNotContain(fixture.CentralComplaintId.ToString(), json, StringComparison.OrdinalIgnoreCase);
    }
}
