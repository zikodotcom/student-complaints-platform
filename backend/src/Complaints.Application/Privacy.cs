using Complaints.Domain;

namespace Complaints.Application;

public static class Privacy
{
    public static bool CanShare(Complaint c, Destination destination, bool shareIdentity, bool shareDocuments)
    {
        if (!Enum.IsDefined(destination))
            return false;
        if (!shareIdentity && !shareDocuments)
            return true;
        return destination switch
        {
            Destination.Administration => c.ConsentAdministration,
            Destination.Parliament => c.ConsentParliament,
            Destination.Mediator => c.ConsentMediator,
            _ => false
        };
    }

    public static bool ValidAssignment(Complaint c, StaffUser owner, StaffUser deputy,
        IReadOnlyCollection<StaffUser> sensitiveReaders)
    {
        if (owner.Id == deputy.Id || !owner.IsActive || !deputy.IsActive ||
            owner.Id == Guid.Empty || deputy.Id == Guid.Empty)
            return false;
        if (!c.Sensitive)
            return sensitiveReaders.Count == 0;

        var ids = sensitiveReaders.Select(reader => reader.Id).ToHashSet();
        return sensitiveReaders.Count is 2 or 3 && ids.Count == sensitiveReaders.Count &&
               ids.Contains(owner.Id) && ids.Contains(deputy.Id) &&
               sensitiveReaders.All(reader => reader.IsActive && reader.Id != Guid.Empty &&
                   (reader.Role != Role.Branch || c.ConsentBranch));
    }
}
