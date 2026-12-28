using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;

namespace Complaints.Infrastructure;

public static class SecretHasher
{
    private static readonly object Context = new();
    private static readonly PasswordHasher<object> Hasher = new();

    public static string Hash(string secret) => Hasher.HashPassword(Context, secret);

    public static bool Verify(string hash, string secret) =>
        Hasher.VerifyHashedPassword(Context, hash, secret) != PasswordVerificationResult.Failed;

    public static string NewToken() => WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));

    public static string TokenHash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    public static string NewTrackingCode()
    {
        const string alphabet = "ABCDEFGHJKMNPQRTUVWXY2346789";
        var code = RandomNumberGenerator.GetString(alphabet, 8);
        return code.Insert(4, "-");
    }
}
