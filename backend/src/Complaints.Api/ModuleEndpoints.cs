using System.ComponentModel.DataAnnotations;
using Complaints.Application;
using Complaints.Domain;
using Complaints.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Complaints.Api;

public static class ModuleEndpoints
{
    private const string Disclaimer = "مبادرة مدنية غير رسمية من منظمة التجديد الطلابي. لا تعوض المساطر الإدارية أو القضائية ولا تضمن النتيجة.";
    public static void MapModuleEndpoints(this WebApplication app)
    {
        app.MapGet("/api/institutions", async (ComplaintsDbContext db, CancellationToken ct) =>
            Results.Ok(await db.Institutions.AsNoTracking().OrderBy(i => i.University).ThenBy(i => i.Name).ToListAsync(ct)));
        app.MapGet("/api/guide", async (ComplaintsDbContext db, CancellationToken ct, string language = "ar") =>
        {
            Input.Require(new[] { "ar", "fr", "zgh" }.Contains(language), "لغة غير مدعومة.");
            return Results.Ok(await db.GuideArticles.Where(a => a.Language == language && a.Published).ToListAsync(ct));
        });
        var group = app.MapGroup("/api/staff");
        group.MapGet("/directory", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            Input.Audit(db, "staff.directory.read", actor.Id);
            await db.SaveChangesAsync(ct);
            return Results.Ok(await db.StaffUsers.Where(u => u.IsActive)
                .OrderBy(u => u.Username).Select(u => new { u.Id, u.Username, u.Role, u.BranchId, u.IsActive }).ToListAsync(ct));
        });
        group.MapGet("/guide", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            Input.Platform(actor);
            return Results.Ok(await db.GuideArticles.OrderBy(a => a.Language).ThenBy(a => a.Title).ToListAsync(ct));
        });
        group.MapGet("/advocacy", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            Input.Central(actor);
            var visible = (await access.Visible(actor, ct)).Select(c => c.Id);
            // A file becomes inaccessible if any member case leaves this officer's scope.
            var files = await db.AdvocacyFiles.Where(f => db.AdvocacyComplaints.Any(l => l.AdvocacyFileId == f.Id) &&
                !db.AdvocacyComplaints.Any(l => l.AdvocacyFileId == f.Id && !visible.Contains(l.ComplaintId)))
                .OrderByDescending(f => f.CreatedAt).Take(100).ToListAsync(ct);
            var fileIds = files.Select(f => f.Id).ToArray();
            var links = await db.AdvocacyComplaints.Where(l => fileIds.Contains(l.AdvocacyFileId)).ToListAsync(ct);
            return Results.Ok(files.Select(f => new { f.Id, f.Title, f.PublicSummary, f.CreatedAt,
                complaintIds = links.Where(l => l.AdvocacyFileId == f.Id).Select(l => l.ComplaintId) }));
        });
        group.MapGet("/branches", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            await access.Staff(ctx, ct);
            return Results.Ok(await db.Branches.OrderBy(b => b.Name).ToListAsync(ct));
        });
        group.MapPost("/branches", async (BranchRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var actor = await access.Staff(ctx, ct);
            Input.Platform(actor);
            var branch = new Branch { Name = input.Name.Trim() };
            db.Branches.Add(branch);
            Input.Audit(db, $"branch.created:{branch.Id}", actor.Id);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/staff/branches/{branch.Id}", branch);
        });
        group.MapPost("/institutions", async (InstitutionRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var actor = await access.Staff(ctx, ct);
            Input.Platform(actor);
            Input.Require(input.BranchId is null || await db.Branches.AnyAsync(b => b.Id == input.BranchId, ct), "الفرع غير موجود.");
            var institution = new Institution { Name = input.Name.Trim(), University = input.University.Trim(), BranchId = input.BranchId };
            db.Institutions.Add(institution);
            Input.Audit(db, $"institution.created:{institution.Id}", actor.Id);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/institutions/{institution.Id}", institution);
        });
        group.MapPut("/guide/{id:guid}", async (Guid id, GuideRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var actor = await access.Staff(ctx, ct);
            Input.Platform(actor);
            Input.Require(id != Guid.Empty && new[] { "ar", "fr", "zgh" }.Contains(input.Language), "معطيات غير صالحة.");
            var article = await db.GuideArticles.SingleOrDefaultAsync(a => a.Id == id, ct);
            if (article is null) { article = new GuideArticle { Id = id }; db.GuideArticles.Add(article); }
            article.Language = input.Language; article.Title = input.Title.Trim(); article.Body = input.Body.Trim(); article.Published = input.Published;
            Input.Audit(db, $"guide.updated:{id}", actor.Id);
            await db.SaveChangesAsync(ct);
            return Results.Ok(article);
        });
        group.MapGet("/complaints/{id:guid}/correspondence", async (Guid id, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            await access.Case(id, actor, ct);
            var now = DateTimeOffset.UtcNow;
            return Results.Ok(await db.Correspondences.Where(l => l.ComplaintId == id).OrderBy(l => l.Deadline)
                .Select(l => new { letter = l, overdue = l.RepliedAt == null && l.Deadline < now }).ToListAsync(ct));
        });
        group.MapPost("/complaints/{id:guid}/correspondence", async (Guid id, LetterRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var actor = await access.Staff(ctx, ct);
            var c = await access.Case(id, actor, ct);
            Input.Require(c.CategoryApproved && !string.IsNullOrWhiteSpace(c.LegalAnswer), "يلزم اعتماد التصنيف والتكييف أولا.");
            if (input.Destination != Destination.Administration) Input.Central(actor);
            Input.Require(Privacy.CanShare(c, input.Destination, input.ShareIdentity, input.ShareDocuments), "لم يوافق الطالب على مشاركة هذه المعطيات.");
            Input.Require(input.Deadline > DateTimeOffset.UtcNow && input.Deadline < DateTimeOffset.UtcNow.AddYears(2), "حدد أجل متابعة صالحا.");
            var letter = new Correspondence
            {
                ComplaintId = id, Recipient = input.Recipient.Trim(), Body = input.Body.Trim() + "\n\n" + Disclaimer,
                Destination = input.Destination, Deadline = input.Deadline.ToUniversalTime(),
                ShareIdentity = input.ShareIdentity, ShareDocuments = input.ShareDocuments
            };
            db.Correspondences.Add(letter);
            Input.Audit(db, $"correspondence.recorded:{letter.Id}", actor.Id, id);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/staff/complaints/{id}/correspondence", letter);
        });
        group.MapPut("/complaints/{id:guid}/correspondence/{letterId:guid}/reply", async (Guid id, Guid letterId, LetterReplyRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var actor = await access.Staff(ctx, ct);
            await access.Case(id, actor, ct);
            var letter = await db.Correspondences.SingleOrDefaultAsync(l => l.Id == letterId && l.ComplaintId == id, ct) ?? throw new ApiFault(404, "");
            letter.Reply = input.Reply.Trim(); letter.RepliedAt = DateTimeOffset.UtcNow;
            Input.Audit(db, "correspondence.reply", actor.Id, id);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
        group.MapGet("/correspondence/overdue", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            var visible = await access.Visible(actor, ct);
            var now = DateTimeOffset.UtcNow;
            return Results.Ok(await db.Correspondences.Where(l => visible.Select(c => c.Id).Contains(l.ComplaintId) && l.RepliedAt == null && l.Deadline < now)
                .OrderBy(l => l.Deadline).Take(200).ToListAsync(ct));
        });
        group.MapPost("/advocacy", async (AdvocacyRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var actor = await access.Staff(ctx, ct);
            Input.Central(actor);
            Input.Require(input.ComplaintIds is { Length: > 0 and <= 100 }, "اختر من ملف واحد إلى مائة ملف.");
            var cases = new List<Complaint>();
            foreach (var id in input.ComplaintIds!.Distinct())
            {
                var c = await access.Case(id, actor, ct);
                Input.Require(c.CategoryApproved, "تتطلب الملفات اعتماد التصنيف.");
                cases.Add(c);
            }
            var file = new AdvocacyFile { Title = input.Title.Trim(), PublicSummary = input.PublicSummary.Trim() };
            db.AdvocacyFiles.Add(file);
            db.AdvocacyComplaints.AddRange(cases.Select(c => new AdvocacyComplaint { ComplaintId = c.Id, AdvocacyFileId = file.Id }));
            foreach (var c in cases) Input.Audit(db, $"advocacy.grouped:{file.Id}", actor.Id, c.Id);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/staff/advocacy/{file.Id}/export", new { file.Id });
        });
        group.MapGet("/advocacy/{id:guid}/export", async (Guid id, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            Input.Central(actor);
            Input.Require(await db.AdvocacyFiles.AnyAsync(f => f.Id == id, ct), "الملف غير موجود.");
            var ids = await db.AdvocacyComplaints.Where(l => l.AdvocacyFileId == id).Select(l => l.ComplaintId).ToListAsync(ct);
            var cases = new List<Complaint>();
            foreach (var caseId in ids) cases.Add(await access.Case(caseId, actor, ct));
            foreach (var c in cases) Input.Audit(db, $"advocacy.exported:{id}", actor.Id, c.Id);
            await db.SaveChangesAsync(ct);
            // Only controlled values leave this endpoint. User-authored text, locations, IDs and files may identify students.
            return Results.Ok(new
            {
                disclaimer = Disclaimer,
                complaintCount = cases.Count,
                categories = cases.GroupBy(c => c.Category).Select(g => new { category = g.Key, count = g.Count() }),
                statuses = cases.GroupBy(c => c.Status).Select(g => new { status = g.Key, count = g.Count() })
            });
        });
        group.MapGet("/indicators", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            var visible = await access.Visible(actor, ct);
            var ids = visible.Select(c => c.Id);
            return Results.Ok(new
            {
                complaints = await visible.CountAsync(ct),
                legallyAnswered = await visible.CountAsync(c => c.LegalAnswer != null, ct),
                closed = await visible.CountAsync(c => c.Status == Status.Closed, ct),
                institutions = await visible.Select(c => c.InstitutionId).Distinct().CountAsync(ct),
                letters = await db.Correspondences.CountAsync(l => ids.Contains(l.ComplaintId), ct),
                lettersAnswered = await db.Correspondences.CountAsync(l => ids.Contains(l.ComplaintId) && l.RepliedAt != null, ct),
                // Closed cases include out-of-scope and unresolved files; this is deliberately not a solved metric.
                byCategory = await visible.GroupBy(c => c.Category).Select(g => new { category = g.Key, total = g.Count(), closed = g.Count(c => c.Status == Status.Closed) }).ToListAsync(ct)
            });
        });
        app.MapFileEndpoints();
    }
}

public sealed record BranchRequest([property: Required, StringLength(256)] string Name);
public sealed record InstitutionRequest([property: Required, StringLength(256)] string Name,
    [property: Required, StringLength(256)] string University, Guid? BranchId);
public sealed record GuideRequest(string Language, [property: Required, StringLength(256)] string Title,
    [property: Required, StringLength(20000)] string Body, bool Published);
public sealed record LetterRequest([property: Required, StringLength(256)] string Recipient,
    [property: Required, StringLength(9000)] string Body, [property: EnumDataType(typeof(Destination))] Destination Destination,
    DateTimeOffset Deadline, bool ShareIdentity, bool ShareDocuments);
public sealed record LetterReplyRequest([property: Required, StringLength(10000)] string Reply);
public sealed record AdvocacyRequest([property: Required, StringLength(256)] string Title,
    [property: Required, StringLength(10000)] string PublicSummary, Guid[]? ComplaintIds);
