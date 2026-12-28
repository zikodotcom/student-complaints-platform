using Complaints.Application;
using Complaints.Domain;
using Complaints.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Complaints.Api;

public static class StudentEndpoints
{
    private static readonly string DummyHash = SecretHasher.Hash("constant-time-missing-principal");

    public static void MapStudentEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/student");
        group.MapPost("/complaints", File).RequireRateLimiting("credentials");
        group.MapPost("/sessions", Track).RequireRateLimiting("credentials");
        group.MapGet("/complaint", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var c = await access.Student(ctx, ct);
            Input.Audit(db, "student.read", complaint: c.Id);
            await db.SaveChangesAsync(ct);
            return Results.Ok(Projections.Student(c,
                await db.Messages.Where(m => m.ComplaintId == c.Id && !m.IsInternal).ToListAsync(ct),
                await db.StatusHistories.Where(h => h.ComplaintId == c.Id).ToListAsync(ct)));
        });
        group.MapPost("/messages", async (MessageRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, IConfiguration config, CancellationToken ct) =>
        {
            Input.Validate(input);
            Input.Require(!input.IsInternal, "غير مسموح بملاحظة داخلية.");
            var c = await access.Student(ctx, ct);
            var wasClosed = c.Status == Status.Closed;
            var history = Workflow.StudentReply(c, input.Body);
            if (history is not null) db.StatusHistories.Add(history);
            if (wasClosed) await AssignPlatform(db, c, config, ct);
            db.Messages.Add(new Message { ComplaintId = c.Id, Body = input.Body.Trim() });
            Input.Touch(c);
            Input.Audit(db, "student.reply", complaint: c.Id);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
        group.MapPut("/consents", async (ConsentRequest input, HttpContext ctx, Access access, ComplaintsDbContext db, IConfiguration config, CancellationToken ct) =>
        {
            var c = await access.Student(ctx, ct);
            c.ConsentBranch = input.Branch;
            c.ConsentAdministration = input.Administration;
            c.ConsentParliament = input.Parliament;
            c.ConsentMediator = input.Mediator;
            // Revocation removes branch access immediately, preserving a return to central triage.
            if (c.Sensitive && !c.ConsentBranch && c.BranchId is not null)
            {
                var previous = c.Status;
                c.BranchId = null;
                c.IsEscalated = false;
                c.Status = Status.Review;
                c.PreviousStatus = null;
                await AssignPlatform(db, c, config, ct);
                db.StatusHistories.Add(new StatusHistory { ComplaintId = c.Id, From = previous, To = Status.Review });
            }
            Input.Touch(c);
            Input.Audit(db, "student.consents.updated", complaint: c.Id);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
        app.MapPost("/api/sessions/logout", async (HttpContext ctx, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var header = ctx.Request.Headers.Authorization.ToString();
            if (header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase) && header.Length < 200)
            {
                var hash = SecretHasher.TokenHash(header[7..]);
                await db.AccessSessions.Where(s => s.TokenHash == hash).ExecuteDeleteAsync(ct);
            }
            return Results.NoContent();
        });
    }

    private static async Task<IResult> File(FileComplaintRequest input, ComplaintsDbContext db, IConfiguration config, CancellationToken ct)
    {
        Input.Validate(input);
        Input.Require(await db.Institutions.AnyAsync(i => i.Id == input.InstitutionId, ct), "المؤسسة غير موجودة.");
        var c = new Complaint
        {
            TrackingNumber = SecretHasher.NewTrackingCode(), SecretCodeHash = SecretHasher.Hash(input.SecretCode),
            Category = input.Category, InstitutionId = input.InstitutionId, Title = input.Title.Trim(),
            Description = input.Description.Trim(), Name = input.Name?.Trim(), Phone = input.Phone?.Trim(),
            Sensitive = input.Sensitive, ConsentBranch = input.ConsentBranch,
            ConsentAdministration = input.ConsentAdministration, ConsentParliament = input.ConsentParliament,
            ConsentMediator = input.ConsentMediator, Status = Status.Open
        };
        await AssignPlatform(db, c, config, ct);
        db.Complaints.Add(c);
        db.StatusHistories.Add(new StatusHistory { ComplaintId = c.Id, To = Status.Open });
        Input.Audit(db, "complaint.created", complaint: c.Id);
        await db.SaveChangesAsync(ct);
        return Results.Created("/api/student/complaint", new
        {
            c.TrackingNumber,
            recoveryAvailable = false,
            warning = "احتفظ برقم التتبع والرمز السري. استرجاع الرمز بالهاتف غير متاح حاليا.",
            disclaimer = "مبادرة مدنية غير رسمية. نلتزم بالجواب والمتابعة ولا نضمن النتيجة."
        });
    }

    internal static async Task AssignPlatform(ComplaintsDbContext db, Complaint c, IConfiguration config, CancellationToken ct)
    {
        var ids = config.GetSection("Sensitive:ReaderIds").Get<Guid[]>() ?? [];
        if (c.Sensitive)
        {
            Input.Require(ids.Distinct().Count() is 2 or 3, "مسار الحالات الحساسة غير مهيأ حاليا.");
            var users = await db.StaffUsers.Where(u => ids.Contains(u.Id) && u.IsActive).ToListAsync(ct);
            Input.Require(users.Count == ids.Distinct().Count(), "مسار الحالات الحساسة غير مهيأ حاليا.");
            var officers = users.Where(u => u.Role == Role.Platform).OrderBy(u => u.Id).ToList();
            Input.Require(officers.Count >= 2, "يلزم مسؤول منصة ونائب ضمن الفريق المختص.");
            c.SensitiveAccessIds = officers.Select(u => u.Id).ToList();
            c.OwnerId = officers[0].Id;
            c.DeputyId = officers[1].Id;
        }
        else
        {
            var officers = await db.StaffUsers.Where(u => u.Role == Role.Platform && u.IsActive).OrderBy(u => u.Id).Take(2).ToListAsync(ct);
            Input.Require(officers.Count == 2, "المنصة غير مهيأة لاستقبال الملفات حاليا.");
            c.OwnerId = officers[0].Id;
            c.DeputyId = officers[1].Id;
        }
    }

    private static async Task<IResult> Track(TrackRequest input, ComplaintsDbContext db, CancellationToken ct)
    {
        Input.Validate(input);
        var number = input.TrackingNumber.ToUpperInvariant();
        var c = await db.Complaints.SingleOrDefaultAsync(c => c.TrackingNumber == number, ct);
        var verified = SecretHasher.Verify(c?.SecretCodeHash ?? DummyHash, input.SecretCode);
        var now = DateTimeOffset.UtcNow;
        if (c is null) return Results.Unauthorized();
        if (c.LockedUntil > now) return Results.Unauthorized();
        if (c.LockedUntil is not null) { c.FailedAttempts = 0; c.LockedUntil = null; }
        if (!verified)
        {
            c.FailedAttempts++;
            if (c.FailedAttempts >= 5) c.LockedUntil = now.AddMinutes(15);
            Input.Audit(db, "student.login.failed", complaint: c.Id);
            Input.Touch(c);
            await db.SaveChangesAsync(ct);
            return Results.Unauthorized();
        }
        c.FailedAttempts = 0;
        c.LockedUntil = null;
        Input.Touch(c);
        var token = SecretHasher.NewToken();
        var expires = now.AddHours(8);
        db.AccessSessions.Add(new AccessSession { TokenHash = SecretHasher.TokenHash(token), ComplaintId = c.Id, ExpiresAt = expires, LastSeenAt = now });
        Input.Audit(db, "student.login", complaint: c.Id);
        await db.SaveChangesAsync(ct);
        return Results.Ok(new { token, expiresAt = expires, idleTimeoutSeconds = 900 });
    }
}

public sealed record ConsentRequest(bool Branch, bool Administration, bool Parliament, bool Mediator);
