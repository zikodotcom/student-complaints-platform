using Complaints.Domain;

namespace Complaints.Application;

public sealed record StudentMessage(string Body, bool FromStudent, DateTimeOffset CreatedAt);
public sealed record StudentEvent(Status To, string? Message, DateTimeOffset CreatedAt);
public sealed record StudentConsents(bool Branch, bool Administration, bool Parliament, bool Mediator);
public sealed record StudentComplaint(string TrackingNumber, Category Category, Guid InstitutionId,
    string Title, string Description, Status Status, string? LegalAnswer, DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt, StudentMessage[] Messages, StudentEvent[] History, StudentConsents Consents, bool Sensitive);

public sealed record StaffComplaint(Guid Id, string TrackingNumber, Category Category, Guid InstitutionId,
    string Title, string Description, string? Name, string? Phone, bool Sensitive, bool ConsentBranch,
    bool ConsentAdministration, bool ConsentParliament, bool ConsentMediator, Status Status,
    bool CategoryApproved, string? LegalAnswer, Guid? OwnerId, Guid? DeputyId, Guid? BranchId,
    bool IsEscalated, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, Guid Version, Guid[] SensitiveAccessIds);

public static class Projections
{
    public static StudentComplaint Student(Complaint c, IEnumerable<Message> messages,
        IEnumerable<StatusHistory> history) =>
        new(c.TrackingNumber, c.Category, c.InstitutionId, c.Title, c.Description, c.Status,
            c.LegalAnswer, c.CreatedAt, c.UpdatedAt,
            messages.Where(m => m.ComplaintId == c.Id && !m.IsInternal)
                .OrderBy(m => m.CreatedAt)
                .Select(m => new StudentMessage(m.Body, m.AuthorId is null, m.CreatedAt)).ToArray(),
            history.Where(h => h.ComplaintId == c.Id).OrderBy(h => h.CreatedAt)
                .Select(h => new StudentEvent(h.To, h.Message, h.CreatedAt)).ToArray(),
            new(c.ConsentBranch, c.ConsentAdministration, c.ConsentParliament, c.ConsentMediator), c.Sensitive);

    public static StaffComplaint Staff(Complaint c) =>
        new(c.Id, c.TrackingNumber, c.Category, c.InstitutionId, c.Title, c.Description,
            c.Name, c.Phone, c.Sensitive, c.ConsentBranch, c.ConsentAdministration,
            c.ConsentParliament, c.ConsentMediator, c.Status, c.CategoryApproved, c.LegalAnswer,
            c.OwnerId, c.DeputyId, c.BranchId, c.IsEscalated, c.CreatedAt, c.UpdatedAt, c.Version, c.SensitiveAccessIds.ToArray());
}
