using Complaints.Domain;
using Complaints.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Complaints.Api;

public static class CaseSearchEndpoints
{
    public static void MapCaseSearchEndpoints(this RouteGroupBuilder group)
    {
        group.MapPost("/complaints/search", async (CaseSearchRequest input, HttpContext ctx, Access access, CancellationToken ct) =>
        {
            var (q, bucket, category, institutionId, page, pageSize) = input;
            var user = await access.Staff(ctx, ct);
            var search = (q ?? "").Trim();
            Input.Require(search.Length <= 120 && page is > 0 and <= 100000 && pageSize is > 0 and <= 100,
                "معطيات البحث غير صالحة.");
            Input.Require(new[] { "all", "active", "waiting", "closed" }.Contains(bucket), "تصفية غير صالحة.");
            var query = await access.Visible(user, ct);
            if (search.Length > 0)
            {
                var normalized = search.ToLowerInvariant();
                query = query.Where(c => c.TrackingNumber.ToLower().Contains(normalized) || c.Title.ToLower().Contains(normalized));
            }
            if (!string.IsNullOrEmpty(category))
            {
                Input.Require(Enum.TryParse<Category>(category, true, out var parsed) && Enum.IsDefined(parsed) &&
                    parsed.ToString().Equals(category, StringComparison.OrdinalIgnoreCase), "تصنيف غير صالح.");
                query = query.Where(c => c.Category == parsed);
            }
            if (institutionId.HasValue) query = query.Where(c => c.InstitutionId == institutionId);
            var grouped = await query.GroupBy(c => c.Status).Select(g => new { Status = g.Key, Count = g.Count() }).ToListAsync(ct);
            var all = grouped.Sum(g => g.Count);
            var closed = grouped.Where(g => g.Status == Status.Closed).Sum(g => g.Count);
            var waiting = grouped.Where(g => g.Status is Status.Info or Status.Wait).Sum(g => g.Count);
            var counts = new CaseCounts(all, all - closed, waiting, closed);
            query = bucket switch
            {
                "active" => query.Where(c => c.Status != Status.Closed),
                "waiting" => query.Where(c => c.Status == Status.Info || c.Status == Status.Wait),
                "closed" => query.Where(c => c.Status == Status.Closed),
                _ => query
            };
            var total = bucket switch { "active" => counts.Active, "waiting" => counts.Waiting, "closed" => counts.Closed, _ => counts.All };
            var items = await query.OrderByDescending(c => c.UpdatedAt).ThenBy(c => c.Id)
                .Skip((page - 1) * pageSize).Take(pageSize)
                .Select(c => new CaseListItem(c.Id, c.TrackingNumber, c.Title, c.Category, c.InstitutionId,
                    c.Status, c.Sensitive, c.OwnerId, c.CreatedAt, c.UpdatedAt, c.CategoryApproved)).ToListAsync(ct);
            return Results.Ok(new { items, total, page, pageSize, counts });
        });
    }
}

public sealed record CaseCounts(int All, int Active, int Waiting, int Closed);
public sealed record CaseSearchRequest(string? Q = null, string Bucket = "all", string? Category = null,
    Guid? InstitutionId = null, int Page = 1, int PageSize = 20);
public sealed record CaseListItem(Guid Id, string TrackingNumber, string Title, Category Category, Guid InstitutionId,
    Status Status, bool Sensitive, Guid? OwnerId, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, bool CategoryApproved);
