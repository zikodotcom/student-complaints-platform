namespace Complaints.Infrastructure;

public sealed class AccessSession
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string TokenHash { get; set; }
    public Guid? StaffUserId { get; set; }
    public Guid? ComplaintId { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset LastSeenAt { get; set; } = DateTimeOffset.UtcNow;
}
