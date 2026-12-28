using System.ComponentModel.DataAnnotations;
using Complaints.Application;
using Complaints.Domain;
using Complaints.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Complaints.Api;

public static class StaffEndpoints
{
    private static readonly string DummyHash = SecretHasher.Hash("missing-staff-login-padding");
    public static void MapStaffEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/staff");
        group.MapCaseSearchEndpoints();
        group.MapPost("/sessions", async (LoginRequest input, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var username = input.Username.Trim().ToLowerInvariant();
            var user = await db.StaffUsers.SingleOrDefaultAsync(u => u.Username == username, ct);
            var ok = SecretHasher.Verify(user?.PasswordHash ?? DummyHash, input.Password);
            var now = DateTimeOffset.UtcNow;
            if (user is null || !user.IsActive || user.LockedUntil > now) return Results.Unauthorized();
            if (user.LockedUntil is not null) { user.FailedAttempts = 0; user.LockedUntil = null; }
            if (!ok)
            {
                user.FailedAttempts++;
                if (user.FailedAttempts >= 5) user.LockedUntil = now.AddMinutes(15);
                Input.Audit(db, "staff.login.failed", user.Id);
                await db.SaveChangesAsync(ct);
                return Results.Unauthorized();
            }
            user.FailedAttempts = 0;
            user.LockedUntil = null;
            var token = SecretHasher.NewToken();
            var expires = now.AddHours(8);
            db.AccessSessions.Add(new AccessSession { TokenHash = SecretHasher.TokenHash(token), StaffUserId = user.Id, ExpiresAt = expires, LastSeenAt = now });
            Input.Audit(db, "staff.login", user.Id);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { token, expiresAt = expires, idleTimeoutSeconds = 1800, user = new { user.Id, user.Role, user.BranchId } });
        }).RequireRateLimiting("credentials");

        group.MapGet("/complaints", async (HttpContext ctx, Access access, CancellationToken ct, int page = 1, int pageSize = 25) =>
        {
            var user = await access.Staff(ctx, ct);
            Input.Require(page > 0 && page <= 100000 && pageSize is > 0 and <= 100, "صفحة غير صالحة.");
            var query = await access.Visible(user, ct);
            var cases = await query.OrderByDescending(c => c.UpdatedAt).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
            return Results.Ok(cases.Select(Projections.Staff));
        });
        group.MapGet("/complaints/{id:guid}", async (Guid id, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var user = await access.Staff(ctx, ct);
            var c = await access.Case(id, user, ct);
            if (user.Role == Role.Platform && c.Status == Status.Open)
                db.StatusHistories.Add(Workflow.Transition(c, user, Status.Review, null));
            Input.Audit(db, "staff.read", user.Id, id);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new
            {
                complaint = Projections.Staff(c),
                messages = await db.Messages.Where(m => m.ComplaintId == id).OrderBy(m => m.CreatedAt).ToListAsync(ct),
                history = await db.StatusHistories.Where(h => h.ComplaintId == id).OrderBy(h => h.CreatedAt).ToListAsync(ct)
            });
        });
        group.MapPut("/complaints/{id:guid}/qualification", async (Guid id, QualificationRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var user = await access.Staff(ctx, ct);
            Input.Platform(user);
            var c = await access.Case(id, user, ct);
            CheckVersion(c, input.Version);
            Input.Require(!c.Sensitive || input.Category == Category.Rights, "الحالة الحساسة تظل ضمن الحقوق والكرامة.");
            c.Category = input.Category;
            c.CategoryApproved = true;
            c.LegalAnswer = input.LegalAnswer.Trim();
            Input.Touch(c);
            Input.Audit(db, "category.approved.legal_answer.recorded", user.Id, id);
            await db.SaveChangesAsync(ct);
            return Results.Ok(Projections.Staff(c));
        });
        group.MapPost("/complaints/{id:guid}/status", async (Guid id, StatusRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, IConfiguration config, CancellationToken ct) =>
        {
            Input.Validate(input);
            var user = await access.Staff(ctx, ct);
            var c = await access.Case(id, user, ct);
            CheckVersion(c, input.Version);
            if (input.Status == Status.Branch)
            {
                c.BranchId = await db.Institutions.Where(i => i.Id == c.InstitutionId).Select(i => i.BranchId).SingleAsync(ct);
                Input.Require(c.BranchId is not null, "لا يوجد فرع مرتبط بالمؤسسة.");
            }
            var history = Workflow.Transition(c, user, input.Status, input.Message);
            // Referrals include an explicit named owner and deputy from the receiving team.
            if (input.Status is Status.Branch or Status.Central)
            {
                Input.Require(input.OwnerId is not null && input.DeputyId is not null, "حدد المسؤول والنائب.");
                await Assign(db, c, input.OwnerId!.Value, input.DeputyId!.Value,
                    input.SensitiveReaderIds ?? c.SensitiveAccessIds.ToArray(), ct);
            }
            else if (input.Status is Status.Review or Status.Closed)
                await StudentEndpoints.AssignPlatform(db, c, config, ct);
            db.StatusHistories.Add(history);
            Input.Audit(db, $"status.{input.Status}", user.Id, id);
            await db.SaveChangesAsync(ct);
            return Results.Ok(Projections.Staff(c));
        });
        group.MapPut("/complaints/{id:guid}/assignment", async (Guid id, AssignmentRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var user = await access.Staff(ctx, ct);
            Input.Platform(user);
            var c = await access.Case(id, user, ct);
            CheckVersion(c, input.Version);
            await Assign(db, c, input.OwnerId, input.DeputyId, input.SensitiveReaderIds ?? [], ct);
            Input.Touch(c);
            Input.Audit(db, "assignment.updated", user.Id, id);
            await db.SaveChangesAsync(ct);
            return Results.Ok(Projections.Staff(c));
        });
        group.MapPost("/complaints/{id:guid}/messages", async (Guid id, MessageRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var user = await access.Staff(ctx, ct);
            var c = await access.Case(id, user, ct);
            db.Messages.Add(new Message { ComplaintId = id, AuthorId = user.Id, Body = input.Body.Trim(), IsInternal = input.IsInternal });
            Input.Touch(c);
            Input.Audit(db, input.IsInternal ? "note.created" : "staff.reply", user.Id, id);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
        group.MapGet("/users", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Platform(await access.Staff(ctx, ct));
            return Results.Ok(await db.StaffUsers.Select(u => new { u.Id, u.Username, u.Role, u.BranchId, u.IsActive }).ToListAsync(ct));
        });
        group.MapPost("/users", async (CreateStaffRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            Input.Validate(input);
            var actor = await access.Staff(ctx, ct);
            Input.Platform(actor);
            Input.Require(input.Role != Role.Branch || await db.Branches.AnyAsync(b => b.Id == input.BranchId, ct), "حدد فرعا موجودا.");
            var user = new StaffUser { Username = input.Username.Trim().ToLowerInvariant(), PasswordHash = SecretHasher.Hash(input.Password), Role = input.Role, BranchId = input.Role == Role.Branch ? input.BranchId : null, IsActive = true };
            db.StaffUsers.Add(user);
            Input.Audit(db, $"staff.created:{user.Id}", actor.Id);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/staff/users/{user.Id}", new { user.Id });
        });
        group.MapPut("/users/{id:guid}/active", async (Guid id, ActiveRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            Input.Platform(actor);
            var user = await db.StaffUsers.SingleOrDefaultAsync(u => u.Id == id, ct) ?? throw new ApiFault(404, "");
            user.IsActive = input.IsActive;
            Input.Audit(db, $"staff.active:{id}:{input.IsActive}", actor.Id);
            if (!input.IsActive) await db.AccessSessions.Where(s => s.StaffUserId == id).ExecuteDeleteAsync(ct);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
        group.MapGet("/complaints/{id:guid}/audit", async (Guid id, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var user = await access.Staff(ctx, ct);
            Input.Platform(user);
            await access.Case(id, user, ct);
            return Results.Ok(await db.AuditEntries.Where(a => a.ComplaintId == id).OrderByDescending(a => a.CreatedAt).Take(500).ToListAsync(ct));
        });
    }

    private static void CheckVersion(Complaint c, Guid version)
    {
        if (c.Version != version) throw new ApiFault(409, "");
    }

    private static async Task Assign(ComplaintsDbContext db, Complaint c, Guid ownerId, Guid deputyId, IReadOnlyCollection<Guid> readers, CancellationToken ct)
    {
        Input.Require(readers.Count <= 3, "تجاوز عدد الأشخاص المسموح به.");
        var ids = readers.Concat([ownerId, deputyId]).Distinct().ToArray();
        var staff = await db.StaffUsers.Where(u => ids.Contains(u.Id)).ToListAsync(ct);
        var owner = staff.SingleOrDefault(u => u.Id == ownerId);
        var deputy = staff.SingleOrDefault(u => u.Id == deputyId);
        Input.Require(owner is not null && deputy is not null, "المسؤول أو النائب غير موجود.");
        var sensitiveReaders = staff.Where(u => readers.Contains(u.Id)).ToArray();
        Input.Require(sensitiveReaders.Length == readers.Count && Privacy.ValidAssignment(c, owner!, deputy!, sensitiveReaders), "تعيين غير صالح.");
        Input.Require(!c.Sensitive || sensitiveReaders.Any(u => u.Role == Role.Platform && u.IsActive),
            "يجب أن تضم اللائحة مسؤول منصة نشطا.");
        // The actor was authorized against the old roster. Check recipients against the proposed one.
        c.SensitiveAccessIds = readers.ToList();
        Input.Require(sensitiveReaders.All(u => Workflow.CanAccess(c, u)) &&
            Workflow.CanAccess(c, owner!) && Workflow.CanAccess(c, deputy!), "المسؤول أو النائب خارج نطاق الملف.");
        if (c.BranchId is not null) Input.Require(owner!.Role == Role.Branch && deputy!.Role == Role.Branch, "حدد مسؤولين من الفرع.");
        else if (c.IsEscalated) Input.Require(owner!.Role == Role.Central && deputy!.Role == Role.Central, "حدد مسؤولين من اللجنة المركزية.");
        else Input.Require(owner!.Role == Role.Platform && deputy!.Role == Role.Platform, "حدد مسؤولي المنصة.");
        c.OwnerId = ownerId;
        c.DeputyId = deputyId;
    }
}

public sealed record QualificationRequest([property: EnumDataType(typeof(Category))] Category Category,
    [property: Required, StringLength(10000)] string LegalAnswer, Guid Version);
public sealed record StatusRequest([property: EnumDataType(typeof(Status))] Status Status,
    [property: StringLength(4000)] string? Message, Guid Version, Guid? OwnerId, Guid? DeputyId,
    Guid[]? SensitiveReaderIds = null);
public sealed record AssignmentRequest(Guid OwnerId, Guid DeputyId, Guid[]? SensitiveReaderIds, Guid Version);
public sealed record ActiveRequest(bool IsActive);
public sealed record CreateStaffRequest([property: Required, RegularExpression("^[a-zA-Z0-9._-]{3,100}$")] string Username,
    [property: Required, StringLength(256, MinimumLength = 12)] string Password,
    [property: EnumDataType(typeof(Role))] Role Role, Guid? BranchId);
