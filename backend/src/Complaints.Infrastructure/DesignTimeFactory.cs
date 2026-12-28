using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Complaints.Infrastructure;

public sealed class DesignTimeFactory : IDesignTimeDbContextFactory<ComplaintsDbContext>
{
    public ComplaintsDbContext CreateDbContext(string[] args)
    {
        // Scaffolding uses provider metadata only. The API owns migration execution.
        var options = new DbContextOptionsBuilder<ComplaintsDbContext>()
            .UseNpgsql(Environment.GetEnvironmentVariable("ConnectionStrings__Default") ?? "Host=localhost")
            .Options;
        return new ComplaintsDbContext(options);
    }
}
