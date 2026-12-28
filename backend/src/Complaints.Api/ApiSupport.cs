using System.ComponentModel.DataAnnotations;
using Complaints.Domain;
using Complaints.Application;
using Complaints.Infrastructure;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;

namespace Complaints.Api;

public sealed class ApiFault(int status, string message) : Exception(message)
{
    public int Status { get; } = status;
}

public sealed class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        var status = ex switch
        {
            ApiFault f => f.Status,
            UnauthorizedAccessException => 403,
            DbUpdateConcurrencyException => 409,
            DbUpdateException => 409,
            InvalidOperationException => 400,
            BadHttpRequestException e => e.StatusCode,
            _ => 500
        };
        if (status == 500) logger.LogError(ex, "Request failed: {TraceId}", ctx.TraceIdentifier);
        await Results.Problem(statusCode: status, title: status switch
        {
            401 => "تعذر التحقق من الدخول.", 403 => "غير مسموح.", 404 => "الملف غير موجود.",
            409 => "تعارض في التحديث. أعد تحميل الملف.", 500 => "تعذر إكمال الطلب.",
            _ => ex is ApiFault or InvalidOperationException ? ex.Message : "طلب غير صالح."
        }).ExecuteAsync(ctx);
        return true;
    }
}

public static class Input
{
    public static void Validate(object value)
    {
        var errors = new List<ValidationResult>();
        if (!Validator.TryValidateObject(value, new ValidationContext(value), errors, true))
            throw new ApiFault(400, string.Join(" ", errors.Select(e => e.ErrorMessage)));
    }
    public static void Require(bool condition, string message)
    {
        if (!condition) throw new ApiFault(400, message);
    }
    public static void Platform(StaffUser user)
    {
        if (user.Role != Role.Platform) throw new UnauthorizedAccessException();
    }
    public static void Central(StaffUser user)
    {
        if (user.Role != Role.Central) throw new UnauthorizedAccessException();
    }
    public static void Audit(ComplaintsDbContext db, string action, Guid? actor = null, Guid? complaint = null) =>
        db.AuditEntries.Add(new AuditEntry { Action = action, ActorId = actor, ComplaintId = complaint });
    public static void Touch(Complaint c) { c.Version = Guid.NewGuid(); c.UpdatedAt = DateTimeOffset.UtcNow; }
}

public sealed class Access(ComplaintsDbContext db)
{
    public async Task<AccessSession> Session(HttpContext ctx, bool staff, CancellationToken ct)
    {
        var header = ctx.Request.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase) || header.Length > 200)
            throw new ApiFault(401, "");
        var hash = SecretHasher.TokenHash(header[7..]);
        var session = await db.AccessSessions.SingleOrDefaultAsync(s => s.TokenHash == hash, ct);
        var now = DateTimeOffset.UtcNow;
        if (session is null || session.ExpiresAt <= now || session.LastSeenAt.AddMinutes(staff ? 30 : 15) <= now ||
            (staff ? session.StaffUserId is null : session.ComplaintId is null)) throw new ApiFault(401, "");
        session.LastSeenAt = now;
        await db.SaveChangesAsync(ct);
        return session;
    }
    public async Task<StaffUser> Staff(HttpContext ctx, CancellationToken ct)
    {
        var session = await Session(ctx, true, ct);
        var user = await db.StaffUsers.SingleOrDefaultAsync(u => u.Id == session.StaffUserId && u.IsActive, ct);
        return user ?? throw new ApiFault(401, "");
    }
    public async Task<Complaint> Student(HttpContext ctx, CancellationToken ct)
    {
        var session = await Session(ctx, false, ct);
        var complaint = await db.Complaints.SingleOrDefaultAsync(c => c.Id == session.ComplaintId, ct) ?? throw new ApiFault(401, "");
        Input.Audit(db, "student.access", complaint: complaint.Id);
        await db.SaveChangesAsync(ct);
        return complaint;
    }
    public async Task<Complaint> Case(Guid id, StaffUser user, CancellationToken ct)
    {
        var c = await db.Complaints.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (c is null || !Workflow.CanAccess(c, user)) throw new ApiFault(404, "");
        Input.Audit(db, "staff.case.access", user.Id, id);
        await db.SaveChangesAsync(ct);
        return c;
    }
    public async Task<IQueryable<Complaint>> Visible(StaffUser user, CancellationToken ct)
    {
        // Provider-side query prevents loading the contents of unauthorized cases into memory.
        Input.Audit(db, "staff.scoped_query", user.Id);
        await db.SaveChangesAsync(ct);
        var q = db.Complaints.Where(c => !c.Sensitive || (c.SensitiveAccessIds.Count >= 2 && c.SensitiveAccessIds.Count <= 3 && c.SensitiveAccessIds.Contains(user.Id)));
        return user.Role switch
        {
            Role.Platform => q,
            Role.Branch => q.Where(c => user.BranchId != null && c.BranchId == user.BranchId && (!c.Sensitive || c.ConsentBranch)),
            Role.Central => q.Where(c => c.IsEscalated),
            _ => q.Where(c => false)
        };
    }
}
