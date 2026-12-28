using Complaints.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Complaints.Infrastructure;

public static class StaffSeeder
{
    public static async Task SeedAsync(ComplaintsDbContext db, IConfiguration configuration)
    {
        var seed = configuration.GetSection("Seed");
        var username = seed["Username"]?.Trim().ToLowerInvariant();
        var password = seed["Password"];
        if (string.IsNullOrWhiteSpace(username) || username.Length > 100 ||
            string.IsNullOrWhiteSpace(password) || password.Length is < 12 or > 256)
            throw new InvalidOperationException("Set Seed__Username (1–100 characters) and Seed__Password (12–256 characters).");

        var roleName = seed["Role"] ?? "Platform";
        if (!Enum.TryParse<Role>(roleName, true, out var role) || !Enum.IsDefined(role) ||
            !role.ToString().Equals(roleName, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Seed__Role must be Platform, Central or Branch.");

        var branchId = seed.GetValue<Guid?>("BranchId");
        if ((role == Role.Branch) != branchId.HasValue ||
            branchId.HasValue && !await db.Branches.AnyAsync(b => b.Id == branchId))
            throw new InvalidOperationException("Provide an existing Seed__BranchId only for Branch staff.");

        var id = seed.GetValue<Guid?>("Id") ?? Guid.NewGuid();
        if (id == Guid.Empty || await db.StaffUsers.AnyAsync(u => u.Username == username || u.Id == id))
            throw new InvalidOperationException("Supply a new username and a unique, non-empty staff ID.");

        db.StaffUsers.Add(new StaffUser
        {
            Id = id,
            Username = username,
            PasswordHash = SecretHasher.Hash(password),
            Role = role,
            BranchId = branchId,
            IsActive = true
        });
        await db.SaveChangesAsync();
        Console.WriteLine($"Created staff account {id} ({role}).");
    }
}
