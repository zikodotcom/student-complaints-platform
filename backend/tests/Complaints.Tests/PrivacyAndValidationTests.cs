using System.ComponentModel.DataAnnotations;
using Complaints.Application;
using Complaints.Domain;
using Xunit;

namespace Complaints.Tests;

public class PrivacyAndValidationTests
{
    [Fact]
    public void StudentProjectionExcludesInternalAndUnrelatedMessages()
    {
        var complaint = new Complaint { TrackingNumber = "ABCD-2345", Name = "Private name", Phone = "123456789" };
        var staff = Guid.NewGuid();
        Message[] messages =
        [
            new() { ComplaintId = complaint.Id, Body = "Internal note", IsInternal = true, AuthorId = staff },
            new() { ComplaintId = complaint.Id, Body = "Student reply" },
            new() { ComplaintId = complaint.Id, Body = "Staff reply", AuthorId = staff },
            new() { ComplaintId = Guid.NewGuid(), Body = "Other complaint" }
        ];
        StatusHistory[] history =
        [
            new() { ComplaintId = complaint.Id, To = Status.Info, Message = "Please clarify" },
            new() { ComplaintId = Guid.NewGuid(), To = Status.Closed, Message = "Other complaint" }
        ];
        var student = Projections.Student(complaint, messages, history);
        Assert.Equal(2, student.Messages.Length);
        Assert.Contains(student.Messages, m => m.Body == "Student reply" && m.FromStudent);
        Assert.Contains(student.Messages, m => m.Body == "Staff reply" && !m.FromStudent);
        Assert.Equal("Please clarify", Assert.Single(student.History).Message);
        Assert.DoesNotContain(typeof(StudentComplaint).GetProperties(), p =>
            p.Name is "Name" or "Phone" or "SecretCodeHash" or "SensitiveAccessIds");
    }

    [Theory]
    [InlineData(Destination.Administration)]
    [InlineData(Destination.Parliament)]
    [InlineData(Destination.Mediator)]
    public void SharingIdentityOrDocumentsRequiresDestinationConsent(Destination destination)
    {
        var complaint = new Complaint();
        Assert.True(Privacy.CanShare(complaint, destination, false, false));
        Assert.False(Privacy.CanShare(complaint, destination, true, false));
        Assert.False(Privacy.CanShare(complaint, destination, false, true));
        complaint.ConsentAdministration = destination == Destination.Administration;
        complaint.ConsentParliament = destination == Destination.Parliament;
        complaint.ConsentMediator = destination == Destination.Mediator;
        Assert.True(Privacy.CanShare(complaint, destination, true, true));
    }

    [Fact]
    public void SensitiveAssignmentRequiresDistinctActiveAuthorizedReaders()
    {
        var owner = new StaffUser { IsActive = true, Role = Role.Platform };
        var deputy = new StaffUser { IsActive = true, Role = Role.Branch };
        var complaint = new Complaint { Sensitive = true };
        Assert.False(Privacy.ValidAssignment(complaint, owner, deputy, [owner, deputy]));
        complaint.ConsentBranch = true;
        Assert.True(Privacy.ValidAssignment(complaint, owner, deputy, [owner, deputy]));
        Assert.False(Privacy.ValidAssignment(complaint, owner, deputy, [owner, owner]));
        deputy.IsActive = false;
        Assert.False(Privacy.ValidAssignment(complaint, owner, deputy, [owner, deputy]));
    }

    private static List<ValidationResult> Validate(string code = "482971", string? confirmation = null,
        string title = "A title", string description = "A sufficiently detailed complaint.",
        bool sensitive = false, Category category = Category.Academic)
    {
        var request = new FileComplaintRequest
        {
            Category = category, InstitutionId = Guid.NewGuid(), Title = title, Description = description,
            SecretCode = code, ConfirmSecretCode = confirmation ?? code, Sensitive = sensitive
        };
        List<ValidationResult> results = [];
        Validator.TryValidateObject(request, new ValidationContext(request), results, true);
        return results;
    }

    [Theory]
    [InlineData("000000")]
    [InlineData("123456")]
    [InlineData("654321")]
    [InlineData("121212")]
    [InlineData("123123")]
    [InlineData("12a456")]
    [InlineData("12345")]
    public void WeakOrMalformedSecretIsRejected(string code) => Assert.NotEmpty(Validate(code));

    [Fact]
    public void ComplaintValidationChecksConfirmationAndContent()
    {
        Assert.Empty(Validate());
        Assert.NotEmpty(Validate(confirmation: "482972"));
        Assert.NotEmpty(Validate(title: ""));
        Assert.NotEmpty(Validate(title: new string('a', 81)));
        Assert.NotEmpty(Validate(description: "short"));
        Assert.NotEmpty(Validate(sensitive: true, category: Category.Academic));
        Assert.Empty(Validate(sensitive: true, category: Category.Rights));
    }
}
