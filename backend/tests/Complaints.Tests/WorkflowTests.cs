using Complaints.Application;
using Complaints.Domain;
using Xunit;

namespace Complaints.Tests;

public class WorkflowTests
{
    private static StaffUser User(Role role, Guid? branch = null) => new()
    {
        Role = role, BranchId = branch, IsActive = true
    };

    [Fact]
    public void AccessIsLimitedByRoleBranchAndEscalation()
    {
        var branch = Guid.NewGuid();
        var complaint = new Complaint { BranchId = branch };
        var platform = User(Role.Platform);
        var sameBranch = User(Role.Branch, branch);
        var otherBranch = User(Role.Branch, Guid.NewGuid());
        var central = User(Role.Central);

        Assert.True(Workflow.CanAccess(complaint, platform));
        Assert.True(Workflow.CanAccess(complaint, sameBranch));
        Assert.False(Workflow.CanAccess(complaint, otherBranch));
        Assert.False(Workflow.CanAccess(complaint, central));
        complaint.IsEscalated = true;
        Assert.True(Workflow.CanAccess(complaint, central));
        platform.IsActive = false;
        Assert.False(Workflow.CanAccess(complaint, platform));
    }

    [Fact]
    public void SensitiveAccessRequiresExplicitAllowlistEvenForPlatform()
    {
        var branch = Guid.NewGuid();
        var platform = User(Role.Platform);
        var branchUser = User(Role.Branch, branch);
        var central = User(Role.Central);
        var complaint = new Complaint
        {
            Sensitive = true, BranchId = branch, IsEscalated = true,
            SensitiveAccessIds = [branchUser.Id, central.Id]
        };

        Assert.False(Workflow.CanAccess(complaint, platform));
        Assert.False(Workflow.CanAccess(complaint, branchUser));
        Assert.True(Workflow.CanAccess(complaint, central));
        complaint.ConsentBranch = true;
        Assert.True(Workflow.CanAccess(complaint, branchUser));
        complaint.SensitiveAccessIds = [platform.Id];
        Assert.False(Workflow.CanAccess(complaint, platform));
        complaint.SensitiveAccessIds = [platform.Id, branchUser.Id, central.Id, Guid.NewGuid()];
        Assert.False(Workflow.CanAccess(complaint, platform));
    }

    [Theory]
    [InlineData(Status.Branch)]
    [InlineData(Status.Central)]
    public void ReferralRequiresApprovedCategory(Status target)
    {
        var complaint = new Complaint { Status = Status.Review, BranchId = Guid.NewGuid() };
        Assert.Throws<InvalidOperationException>(() => Workflow.Transition(complaint, User(Role.Platform), target, null));
        Assert.Equal(Status.Review, complaint.Status);
        complaint.CategoryApproved = true;
        var history = Workflow.Transition(complaint, User(Role.Platform), target, null);
        Assert.Equal(target, complaint.Status);
        Assert.Equal(Status.Review, history.From);
        Assert.Equal(target, history.To);
    }

    [Fact]
    public void SensitiveBranchReferralRequiresConsent()
    {
        var platform = User(Role.Platform);
        var complaint = new Complaint
        {
            Status = Status.Review, Sensitive = true, CategoryApproved = true,
            BranchId = Guid.NewGuid(), SensitiveAccessIds = [platform.Id, Guid.NewGuid()]
        };
        Assert.Throws<InvalidOperationException>(() => Workflow.Transition(complaint, platform, Status.Branch, null));
        complaint.ConsentBranch = true;
        Workflow.Transition(complaint, platform, Status.Branch, null);
        Assert.Equal(Status.Branch, complaint.Status);
    }

    [Theory]
    [InlineData(Status.Info)]
    [InlineData(Status.Closed)]
    public void InformationAndClosureRequireStudentMessage(Status target)
    {
        var complaint = new Complaint { Status = Status.Review };
        var platform = User(Role.Platform);
        Assert.Throws<InvalidOperationException>(() => Workflow.Transition(complaint, platform, target, "  "));
        var history = Workflow.Transition(complaint, platform, target, "  Student message  ");
        Assert.Equal("Student message", history.Message);
        Assert.Equal(platform.Id, history.ActorId);
    }

    [Theory]
    [InlineData(Role.Branch)]
    [InlineData(Role.Central)]
    public void BranchAndCentralCannotClose(Role role)
    {
        var branch = Guid.NewGuid();
        var complaint = new Complaint { Status = Status.Review, BranchId = branch, IsEscalated = true };
        Assert.Throws<InvalidOperationException>(() => Workflow.Transition(complaint, User(role, branch), Status.Closed, "Reason"));
        Assert.Equal(Status.Review, complaint.Status);
    }

    [Fact]
    public void StudentReplyRestoresPreviousStatusAndReopensClosedComplaint()
    {
        var complaint = new Complaint { Status = Status.Branch, BranchId = Guid.NewGuid() };
        Workflow.Transition(complaint, User(Role.Platform), Status.Info, "Please clarify");
        Assert.Equal(Status.Branch, complaint.PreviousStatus);
        var restored = Workflow.StudentReply(complaint, "Details");
        Assert.Equal(Status.Branch, complaint.Status);
        Assert.Equal(Status.Info, restored?.From);
        Assert.Null(restored?.ActorId);
        Workflow.Transition(complaint, User(Role.Platform), Status.Closed, "Resolved");
        var reopened = Workflow.StudentReply(complaint, "Further details");
        Assert.Equal(Status.Review, complaint.Status);
        Assert.Equal(Status.Closed, reopened?.From);
    }

    [Fact]
    public void BlankStudentReplyIsRejected()
    {
        Assert.Throws<InvalidOperationException>(() => Workflow.StudentReply(new Complaint(), "  "));
    }

    [Theory]
    [InlineData(Status.Exec)]
    [InlineData(Status.Mps)]
    public void ExecutiveAndParliamentaryStatusesRequireCentralRole(Status target)
    {
        var branch = Guid.NewGuid();
        var complaint = new Complaint { Status = Status.Review, BranchId = branch, IsEscalated = true };
        Assert.Throws<InvalidOperationException>(() => Workflow.Transition(complaint, User(Role.Platform), target, null));
        Assert.Throws<InvalidOperationException>(() => Workflow.Transition(complaint, User(Role.Branch, branch), target, null));
        Workflow.Transition(complaint, User(Role.Central), target, null);
        Assert.Equal(target, complaint.Status);
    }

    [Fact]
    public void CallRequiresPhoneNumber()
    {
        var complaint = new Complaint { Status = Status.Review };
        var platform = User(Role.Platform);
        Assert.Throws<InvalidOperationException>(() => Workflow.Transition(complaint, platform, Status.Call, null));
        complaint.Phone = "+962790000000";
        Workflow.Transition(complaint, platform, Status.Call, null);
        Assert.Equal(Status.Call, complaint.Status);
    }
}
