using System.ComponentModel.DataAnnotations;
using Complaints.Domain;

namespace Complaints.Application;

public sealed class FileComplaintRequest : IValidatableObject
{
    [Required, EnumDataType(typeof(Category))]
    public required Category Category { get; init; }
    public required Guid InstitutionId { get; init; }
    [Required, StringLength(80)]
    public string Title { get; init; } = "";
    [Required, StringLength(10000, MinimumLength = 15)]
    public string Description { get; init; } = "";
    [StringLength(120)]
    public string? Name { get; init; }
    [RegularExpression(@"[+]?[0-9 ]{8,20}")]
    public string? Phone { get; init; }
    public bool Sensitive { get; init; }
    public bool ConsentBranch { get; init; }
    public bool ConsentAdministration { get; init; }
    public bool ConsentParliament { get; init; }
    public bool ConsentMediator { get; init; }
    [Required, RegularExpression("^[0-9]{6}$")]
    public string SecretCode { get; init; } = "";
    [Required, Compare(nameof(SecretCode))]
    public string ConfirmSecretCode { get; init; } = "";

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (InstitutionId == Guid.Empty)
            yield return new("اختر المؤسسة.", [nameof(InstitutionId)]);
        if (Sensitive && Category != Domain.Category.Rights)
            yield return new("الحالة الحساسة تخص فئة حقوق وكرامة.", [nameof(Sensitive)]);
        if (string.IsNullOrWhiteSpace(Description) || Description.Trim().Length < 15)
            yield return new("يجب أن يتضمن الوصف 15 حرفا على الأقل.", [nameof(Description)]);
        if (SecretCode is not { Length: 6 } || !SecretCode.All(char.IsAsciiDigit) ||
            SecretCode.Distinct().Count() <= 2 ||
            "01234567890123456789".Contains(SecretCode) ||
            "98765432109876543210".Contains(SecretCode) ||
            SecretCode[..3] == SecretCode[3..])
            yield return new("اختر رمزا أصعب.", [nameof(SecretCode)]);
    }
}

public sealed class TrackRequest
{
    [Required, RegularExpression("^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$")]
    public string TrackingNumber { get; init; } = "";
    [Required, RegularExpression("^[0-9]{6}$")]
    public string SecretCode { get; init; } = "";
}

public sealed class LoginRequest
{
    [Required, StringLength(100)]
    public string Username { get; init; } = "";
    [Required, StringLength(256)]
    public string Password { get; init; } = "";
}

public sealed class TransitionRequest
{
    [EnumDataType(typeof(Status))]
    public required Status Status { get; init; }
    [StringLength(4000)]
    public string? Message { get; init; }
}

public sealed class MessageRequest
{
    [Required, StringLength(4000)]
    public string Body { get; init; } = "";
    public bool IsInternal { get; init; }
}
