using Complaints.Domain;
using Microsoft.EntityFrameworkCore;

namespace Complaints.Infrastructure;

public sealed class ComplaintsDbContext(DbContextOptions<ComplaintsDbContext> options) : DbContext(options)
{
    public DbSet<Complaint> Complaints => Set<Complaint>();
    public DbSet<StaffUser> StaffUsers => Set<StaffUser>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<Institution> Institutions => Set<Institution>();
    public DbSet<Message> Messages => Set<Message>();
    public DbSet<StatusHistory> StatusHistories => Set<StatusHistory>();
    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();
    public DbSet<Correspondence> Correspondences => Set<Correspondence>();
    public DbSet<AdvocacyFile> AdvocacyFiles => Set<AdvocacyFile>();
    public DbSet<AdvocacyComplaint> AdvocacyComplaints => Set<AdvocacyComplaint>();
    public DbSet<GuideArticle> GuideArticles => Set<GuideArticle>();
    public DbSet<AccessSession> AccessSessions => Set<AccessSession>();
    public DbSet<Attachment> Attachments => Set<Attachment>();

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        RefreshVersions();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        RefreshVersions();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private void RefreshVersions()
    {
        foreach (var entry in ChangeTracker.Entries<Complaint>().Where(e => e.State == EntityState.Modified))
            entry.Entity.Version = Guid.NewGuid();

        foreach (var entry in ChangeTracker.Entries<StaffUser>().Where(e => e.State == EntityState.Modified))
            entry.Entity.Version = Guid.NewGuid();
    }

    protected override void OnModelCreating(ModelBuilder model)
    {
        var complaint = model.Entity<Complaint>();
        complaint.Property(c => c.Category).HasConversion<string>().HasMaxLength(32);
        complaint.Property(c => c.Status).HasConversion<string>().HasMaxLength(32);
        complaint.Property(c => c.PreviousStatus).HasConversion<string>().HasMaxLength(32);
        complaint.HasIndex(c => c.TrackingNumber).IsUnique();
        complaint.HasIndex(c => new { c.Status, c.UpdatedAt });
        complaint.Property(c => c.TrackingNumber).HasMaxLength(9);
        complaint.Property(c => c.SecretCodeHash).HasMaxLength(512);
        complaint.Property(c => c.Title).HasMaxLength(256);
        complaint.Property(c => c.Description).HasMaxLength(10000);
        complaint.Property(c => c.Name).HasMaxLength(256);
        complaint.Property(c => c.Phone).HasMaxLength(40);
        complaint.Property(c => c.LegalAnswer).HasMaxLength(10000);
        complaint.Property(c => c.Version).IsConcurrencyToken();
        complaint.HasOne<Institution>().WithMany().HasForeignKey(c => c.InstitutionId);
        complaint.HasOne<StaffUser>().WithMany().HasForeignKey(c => c.OwnerId);
        complaint.HasOne<StaffUser>().WithMany().HasForeignKey(c => c.DeputyId);
        complaint.HasOne<Branch>().WithMany().HasForeignKey(c => c.BranchId);

        var staff = model.Entity<StaffUser>();
        staff.Property(u => u.Role).HasConversion<string>().HasMaxLength(32);
        staff.Property(u => u.Version).IsConcurrencyToken();
        staff.HasIndex(u => u.Username).IsUnique();
        staff.Property(u => u.Username).HasMaxLength(100);
        staff.Property(u => u.PasswordHash).HasMaxLength(512);
        staff.HasOne<Branch>().WithMany().HasForeignKey(u => u.BranchId);

        model.Entity<Branch>().Property(b => b.Name).HasMaxLength(256);
        var institution = model.Entity<Institution>();
        institution.Property(i => i.Name).HasMaxLength(256);
        institution.Property(i => i.University).HasMaxLength(256);
        institution.HasOne<Branch>().WithMany().HasForeignKey(i => i.BranchId);

        var message = model.Entity<Message>();
        message.HasIndex(m => new { m.ComplaintId, m.CreatedAt });
        message.Property(m => m.Body).HasMaxLength(10000);
        message.HasOne<Complaint>().WithMany().HasForeignKey(m => m.ComplaintId);
        message.HasOne<StaffUser>().WithMany().HasForeignKey(m => m.AuthorId);

        var history = model.Entity<StatusHistory>();
        history.Property(h => h.From).HasConversion<string>().HasMaxLength(32);
        history.Property(h => h.To).HasConversion<string>().HasMaxLength(32);
        history.HasIndex(h => new { h.ComplaintId, h.CreatedAt });
        history.Property(h => h.Message).HasMaxLength(10000);
        history.HasOne<Complaint>().WithMany().HasForeignKey(h => h.ComplaintId);
        history.HasOne<StaffUser>().WithMany().HasForeignKey(h => h.ActorId);

        var audit = model.Entity<AuditEntry>();
        audit.HasIndex(a => new { a.ComplaintId, a.CreatedAt });
        audit.Property(a => a.Action).HasMaxLength(256);
        audit.HasOne<StaffUser>().WithMany().HasForeignKey(a => a.ActorId);
        audit.HasOne<Complaint>().WithMany().HasForeignKey(a => a.ComplaintId);

        var letter = model.Entity<Correspondence>();
        letter.Property(l => l.Destination).HasConversion<string>().HasMaxLength(32);
        letter.Property(l => l.Recipient).HasMaxLength(256);
        letter.Property(l => l.Body).HasMaxLength(10000);
        letter.Property(l => l.Reply).HasMaxLength(10000);
        letter.HasIndex(l => l.Deadline);
        letter.HasOne<Complaint>().WithMany().HasForeignKey(l => l.ComplaintId);

        var file = model.Entity<AdvocacyFile>();
        file.Property(f => f.Title).HasMaxLength(256);
        file.Property(f => f.PublicSummary).HasMaxLength(10000);
        var link = model.Entity<AdvocacyComplaint>();
        link.HasKey(l => new { l.AdvocacyFileId, l.ComplaintId });
        link.HasOne<AdvocacyFile>().WithMany().HasForeignKey(l => l.AdvocacyFileId);
        link.HasOne<Complaint>().WithMany().HasForeignKey(l => l.ComplaintId);

        var article = model.Entity<GuideArticle>();
        article.Property(a => a.Language).HasMaxLength(16);
        article.Property(a => a.Title).HasMaxLength(256);
        article.Property(a => a.Body).HasMaxLength(20000);
        article.HasIndex(a => new { a.Language, a.Published });

        var attachment = model.Entity<Attachment>();
        attachment.Property(a => a.OriginalName).HasMaxLength(256);
        attachment.Property(a => a.ContentType).HasMaxLength(100);
        attachment.HasOne<Complaint>().WithMany().HasForeignKey(a => a.ComplaintId);

        var session = model.Entity<AccessSession>();
        session.ToTable(t => t.HasCheckConstraint("CK_AccessSessions_OnePrincipal",
            "(\"StaffUserId\" IS NULL) <> (\"ComplaintId\" IS NULL)"));
        session.HasIndex(s => s.TokenHash).IsUnique();
        session.HasIndex(s => s.ExpiresAt);
        session.Property(s => s.TokenHash).HasMaxLength(64);
        session.HasOne<StaffUser>().WithMany().HasForeignKey(s => s.StaffUserId);
        session.HasOne<Complaint>().WithMany().HasForeignKey(s => s.ComplaintId);

        foreach (var foreignKey in model.Model.GetEntityTypes().SelectMany(e => e.GetForeignKeys()))
            foreignKey.DeleteBehavior = DeleteBehavior.Restrict;
    }
}
