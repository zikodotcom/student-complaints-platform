namespace Complaints.Domain;

public enum Category { Academic, Administrative, Social, Infrastructure, Digital, Guidance, Rights }
public enum Role { Platform, Branch, Central }
public enum Status { Open, Review, Info, Branch, Central, Wait, Exec, Mps, Call, Closed }
public enum Destination { Administration, Parliament, Mediator }

public class Complaint
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string TrackingNumber { get; set; } = "";
    public string SecretCodeHash { get; set; } = "";
    public Category Category { get; set; }
    public Guid InstitutionId { get; set; }
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public string? Name { get; set; }
    public string? Phone { get; set; }
    public bool Sensitive { get; set; }
    public bool ConsentBranch { get; set; }
    public bool ConsentAdministration { get; set; }
    public bool ConsentParliament { get; set; }
    public bool ConsentMediator { get; set; }
    public Status Status { get; set; }
    public Status? PreviousStatus { get; set; }
    public bool CategoryApproved { get; set; }
    public string? LegalAnswer { get; set; }
    public Guid? OwnerId { get; set; }
    public Guid? DeputyId { get; set; }
    public Guid? BranchId { get; set; }
    public bool IsEscalated { get; set; }
    public List<Guid> SensitiveAccessIds { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public int FailedAttempts { get; set; }
    public DateTimeOffset? LockedUntil { get; set; }
    public Guid Version { get; set; } = Guid.NewGuid();
}

public class StaffUser
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Username { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public Role Role { get; set; }
    public Guid? BranchId { get; set; }
    public bool IsActive { get; set; }
    public int FailedAttempts { get; set; }
    public DateTimeOffset? LockedUntil { get; set; }
    public Guid Version { get; set; } = Guid.NewGuid();
}

public class Branch
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = "";
}

public class Institution
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = "";
    public string University { get; set; } = "";
    public Guid? BranchId { get; set; }
}

public class Message
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ComplaintId { get; set; }
    public string Body { get; set; } = "";
    public bool IsInternal { get; set; }
    public Guid? AuthorId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class StatusHistory
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ComplaintId { get; set; }
    public Status? From { get; set; }
    public Status To { get; set; }
    public Guid? ActorId { get; set; }
    public string? Message { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class AuditEntry
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? ActorId { get; set; }
    public Guid? ComplaintId { get; set; }
    public string Action { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Correspondence
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ComplaintId { get; set; }
    public string Recipient { get; set; } = "";
    public string Body { get; set; } = "";
    public DateTimeOffset Deadline { get; set; }
    public string? Reply { get; set; }
    public DateTimeOffset? RepliedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public bool ShareIdentity { get; set; }
    public bool ShareDocuments { get; set; }
    public Destination Destination { get; set; }
}

public class AdvocacyFile
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = "";
    public string PublicSummary { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class AdvocacyComplaint
{
    public Guid AdvocacyFileId { get; set; }
    public Guid ComplaintId { get; set; }
}

public class GuideArticle
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Language { get; set; } = "";
    public string Title { get; set; } = "";
    public string Body { get; set; } = "";
    public bool Published { get; set; }
}
