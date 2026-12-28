using Complaints.Domain;

namespace Complaints.Application;

public static class Workflow
{
    public static bool CanAccess(Complaint c, StaffUser user)
    {
        if (!user.IsActive || user.Id == Guid.Empty)
            return false;
        if (c.Sensitive && (c.SensitiveAccessIds.Count is < 2 or > 3 ||
                            !c.SensitiveAccessIds.Contains(user.Id)))
            return false;

        return user.Role switch
        {
            Role.Platform => true,
            Role.Branch => user.BranchId.HasValue && user.BranchId == c.BranchId &&
                           (!c.Sensitive || c.ConsentBranch),
            Role.Central => c.IsEscalated,
            _ => false
        };
    }

    public static StatusHistory Transition(Complaint c, StaffUser user, Status target, string? message)
    {
        if (!CanAccess(c, user))
            throw new UnauthorizedAccessException();

        bool allowed = user.Role switch
        {
            Role.Platform => target is Status.Review or Status.Info or Status.Branch or Status.Central
                or Status.Call or Status.Wait or Status.Closed,
            Role.Branch => target is Status.Review or Status.Central or Status.Info or Status.Wait or Status.Call,
            Role.Central => target is Status.Review or Status.Exec or Status.Mps or Status.Info or Status.Wait or Status.Call,
            _ => false
        };
        if (!allowed || target == c.Status || c.Status == Status.Closed)
            throw new InvalidOperationException("انتقال غير مسموح.");
        if (target is Status.Branch or Status.Central && !c.CategoryApproved)
            throw new InvalidOperationException("يجب اعتماد التصنيف أولا.");
        if (target == Status.Branch && (c.BranchId is null || c.Sensitive && !c.ConsentBranch))
            throw new InvalidOperationException("تعذرت الإحالة إلى الفرع.");
        if (target is Status.Info or Status.Closed && string.IsNullOrWhiteSpace(message))
            throw new InvalidOperationException("يجب كتابة رسالة للطالب.");
        if (target == Status.Call && string.IsNullOrWhiteSpace(c.Phone))
            throw new InvalidOperationException("لا يوجد رقم هاتف.");

        return Change(c, target, user.Id, message?.Trim());
    }

    public static StatusHistory? StudentReply(Complaint c, string body)
    {
        if (string.IsNullOrWhiteSpace(body))
            throw new InvalidOperationException("الرسالة فارغة.");
        return c.Status switch
        {
            Status.Info => Change(c, c.PreviousStatus ?? Status.Review, null, null),
            Status.Closed => Change(c, Status.Review, null, null),
            _ => null
        };
    }

    private static StatusHistory Change(Complaint c, Status target, Guid? actor, string? message)
    {
        var history = new StatusHistory
        {
            ComplaintId = c.Id, From = c.Status, To = target, ActorId = actor, Message = message
        };
        c.PreviousStatus = target == Status.Info ? c.Status : null;
        c.Status = target;
        c.UpdatedAt = history.CreatedAt;
        c.Version = Guid.NewGuid();
        if (target is Status.Review or Status.Closed or Status.Central)
            c.BranchId = null;
        if (target is Status.Review or Status.Closed or Status.Central or Status.Branch)
            c.IsEscalated = target == Status.Central;
        return history;
    }
}
