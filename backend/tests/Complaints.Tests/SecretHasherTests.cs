using System.Text.RegularExpressions;
using Complaints.Infrastructure;
using Xunit;

namespace Complaints.Tests;

public class SecretHasherTests
{
    [Fact]
    public void SecretHashVerifiesOnlyCorrectCode()
    {
        var hash = SecretHasher.Hash("482971");
        Assert.NotEqual("482971", hash);
        Assert.True(SecretHasher.Verify(hash, "482971"));
        Assert.False(SecretHasher.Verify(hash, "482972"));
        Assert.NotEqual(hash, SecretHasher.Hash("482971"));
    }

    [Fact]
    public void TokensAndTrackingNumbersHaveExpectedFormats()
    {
        var token = SecretHasher.NewToken();
        Assert.Matches(new Regex("^[A-Za-z0-9_-]{43}$"), token);
        Assert.Matches(new Regex("^[A-F0-9]{64}$"), SecretHasher.TokenHash(token));
        Assert.Equal(SecretHasher.TokenHash(token), SecretHasher.TokenHash(token));
        Assert.NotEqual(SecretHasher.TokenHash(token), SecretHasher.TokenHash(SecretHasher.NewToken()));
        Assert.Matches(new Regex("^[A-Z2-9]{4}-[A-Z2-9]{4}$"), SecretHasher.NewTrackingCode());
    }
}
