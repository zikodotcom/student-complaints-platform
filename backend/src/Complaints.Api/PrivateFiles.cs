using System.Buffers.Binary;
using System.Net.Sockets;
using System.Text;
using Complaints.Infrastructure;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace Complaints.Api;

// Files never live below wwwroot. A functioning scanner is required for every upload.
public sealed class PrivateFiles
{
    public const int MaximumBytes = 5 * 1024 * 1024;
    private readonly string root;
    private readonly string? scannerHost;
    private readonly int scannerPort;
    private readonly IDataProtector protector;
    public PrivateFiles(IConfiguration config, IWebHostEnvironment env, IDataProtectionProvider provider)
    {
        root = config["Files:Root"] ?? Path.Combine(env.ContentRootPath, "private-files");
        scannerHost = config["Files:ScannerHost"];
        scannerPort = config.GetValue("Files:ScannerPort", 3310);
        protector = provider.CreateProtector("Tawassol.PrivateAttachments.v1");
    }

    public async Task<byte[]> ValidateAndScan(Stream stream, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(scannerHost)) throw new ApiFault(503, "خدمة فحص الملفات غير مهيأة.");
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int read;
        while ((read = await stream.ReadAsync(chunk, ct)) > 0)
        {
            if (buffer.Length + read > MaximumBytes) throw new ApiFault(413, "حجم الملف يتجاوز 5 ميغابايت.");
            await buffer.WriteAsync(chunk.AsMemory(0, read), ct);
        }
        var bytes = buffer.ToArray();
        Input.Require(bytes.Length >= 12 && bytes.AsSpan(0, 5).SequenceEqual("%PDF-"u8) &&
            Encoding.ASCII.GetString(bytes, Math.Max(0, bytes.Length - 1024), Math.Min(bytes.Length, 1024)).Contains("%%EOF"),
            "تقبل حاليا وثائق PDF فقط. الصور غير مدعومة حتى تهيئة إزالة بياناتها الوصفية.");
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(30));
        try
        {
            using var client = new TcpClient();
            await client.ConnectAsync(scannerHost, scannerPort, timeout.Token);
            await using var network = client.GetStream();
            await network.WriteAsync("zINSTREAM\0"u8.ToArray(), timeout.Token);
            var size = new byte[4];
            for (var offset = 0; offset < bytes.Length; offset += 65536)
            {
                var count = Math.Min(65536, bytes.Length - offset);
                BinaryPrimitives.WriteInt32BigEndian(size, count);
                await network.WriteAsync(size, timeout.Token);
                await network.WriteAsync(bytes.AsMemory(offset, count), timeout.Token);
            }
            await network.WriteAsync(new byte[4], timeout.Token);
            var response = new byte[2048];
            var length = 0;
            while (length < response.Length)
            {
                var count = await network.ReadAsync(response.AsMemory(length), timeout.Token);
                if (count == 0) break;
                length += count;
                if (response.AsSpan(0, length).Contains((byte)0)) break;
            }
            var result = Encoding.UTF8.GetString(response, 0, length).TrimEnd('\0', '\n');
            if (result != "stream: OK") throw new ApiFault(400, "رفض فحص الأمان هذا الملف.");
            return bytes;
        }
        catch (Exception e) when (e is SocketException or IOException or OperationCanceledException)
        {
            throw new ApiFault(503, "خدمة فحص الملفات غير متاحة حاليا.");
        }
    }

    public async Task Save(Guid id, byte[] bytes, CancellationToken ct)
    {
        Directory.CreateDirectory(root);
        await File.WriteAllBytesAsync(Path.Combine(root, id.ToString("N")), protector.Protect(bytes), ct);
    }
    public async Task<byte[]> Read(Guid id, CancellationToken ct)
    {
        var path = Path.Combine(root, id.ToString("N"));
        if (!File.Exists(path)) throw new ApiFault(404, "");
        return protector.Unprotect(await File.ReadAllBytesAsync(path, ct));
    }
    public void Delete(Guid id)
    {
        var path = Path.Combine(root, id.ToString("N"));
        if (File.Exists(path)) File.Delete(path);
    }
}

public static class FileEndpoints
{
    public static void MapFileEndpoints(this WebApplication app)
    {
        app.MapPost("/api/student/attachments", async (HttpContext ctx, Access access, ComplaintsDbContext db, PrivateFiles files, CancellationToken ct) =>
        {
            var c = await access.Student(ctx, ct);
            Input.Require(ctx.Request.ContentType?.Split(';')[0] == "application/pdf", "تقبل حاليا وثائق PDF فقط.");
            if (await db.Attachments.CountAsync(a => a.ComplaintId == c.Id, ct) >= 10) throw new ApiFault(400, "الحد الأقصى عشرة مرفقات.");
            var bytes = await files.ValidateAndScan(ctx.Request.Body, ct);
            var attachment = new Attachment { ComplaintId = c.Id, OriginalName = "document.pdf", ContentType = "application/pdf", Length = bytes.Length };
            await files.Save(attachment.Id, bytes, ct);
            try
            {
                db.Attachments.Add(attachment);
                Input.Touch(c); // Serializes concurrent uploads against the case attachment limit.
                Input.Audit(db, "attachment.created", complaint: c.Id);
                await db.SaveChangesAsync(ct);
            }
            catch { files.Delete(attachment.Id); throw; }
            return Results.Created($"/api/student/attachments/{attachment.Id}", new { attachment.Id, attachment.ContentType, attachment.Length });
        });
        app.MapGet("/api/student/attachments", async (HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var c = await access.Student(ctx, ct);
            return Results.Ok(await db.Attachments.Where(a => a.ComplaintId == c.Id)
                .Select(a => new { a.Id, a.ContentType, a.Length, a.CreatedAt }).ToListAsync(ct));
        });
        app.MapGet("/api/student/attachments/{id:guid}", async (Guid id, HttpContext ctx, Access access, ComplaintsDbContext db, PrivateFiles files, CancellationToken ct) =>
        {
            var c = await access.Student(ctx, ct);
            if (!await db.Attachments.AnyAsync(a => a.Id == id && a.ComplaintId == c.Id, ct)) throw new ApiFault(404, "");
            Input.Audit(db, "attachment.read.student", complaint: c.Id);
            await db.SaveChangesAsync(ct);
            return Results.File(await files.Read(id, ct), "application/octet-stream", "document.pdf");
        });
        app.MapGet("/api/staff/complaints/{caseId:guid}/attachments", async (Guid caseId, HttpContext ctx, Access access, ComplaintsDbContext db, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            await access.Case(caseId, actor, ct);
            Input.Audit(db, "attachments.list.staff", actor.Id, caseId);
            await db.SaveChangesAsync(ct);
            return Results.Ok(await db.Attachments.Where(a => a.ComplaintId == caseId).ToListAsync(ct));
        });
        app.MapGet("/api/staff/complaints/{caseId:guid}/attachments/{id:guid}", async (Guid caseId, Guid id, HttpContext ctx, Access access, ComplaintsDbContext db, PrivateFiles files, CancellationToken ct) =>
        {
            var actor = await access.Staff(ctx, ct);
            await access.Case(caseId, actor, ct);
            if (!await db.Attachments.AnyAsync(a => a.Id == id && a.ComplaintId == caseId, ct)) throw new ApiFault(404, "");
            Input.Audit(db, "attachment.read.staff", actor.Id, caseId);
            await db.SaveChangesAsync(ct);
            return Results.File(await files.Read(id, ct), "application/octet-stream", "document.pdf");
        });
    }
}
