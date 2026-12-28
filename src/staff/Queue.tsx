import { useState } from 'react'
import { download, type StaffComplaint, type Indicators, type Correspondence } from '../api'
import { dateLabel, categoryLabel, statusLabel, t } from '../ui'
import { staff, useDesk, Save, TextInput } from './shared'
import { DashboardIcon } from './DashboardLayout'

export type Group = { id: string; title: string; publicSummary: string; complaintIds: string[] }
type Props = {
  cases: StaffComplaint[]
  stats: Indicators
  overdue: Correspondence[]
  page: number
  pageSize: number
  groups: Group[]
  navigate: (page: number, id?: string) => void
  mode?: 'overview' | 'cases' | 'correspondence' | 'advocacy' | 'all'
}
export default function Queue({ cases, stats, overdue, page, pageSize, groups, navigate, mode = 'all' }: Props) {
  const { lang, role, run } = useDesk()
  const [selected, setSelected] = useState<Record<string, string>>({})
  const overview = mode === 'overview' || mode === 'all'
  const showCases = overview || mode === 'cases' || mode === 'advocacy'
  const showAdvocacy = role === 'Central' && (mode === 'advocacy' || mode === 'all')
  const metrics = [
    [t(lang, 'الملفات', 'Dossiers'), stats.complaints],
    [t(lang, 'جواب قانوني', 'Réponse juridique'), stats.legallyAnswered],
    [t(lang, 'مغلقة', 'Clôturés'), stats.closed],
    [t(lang, 'المؤسسات', 'Établissements'), stats.institutions],
    [t(lang, 'المراسلات', 'Courriers'), stats.letters],
    [t(lang, 'ردود واردة', 'Réponses reçues'), stats.lettersAnswered],
  ]
  return (
    <>
      {overview && <div className="stats staff-stats">
        {metrics.map(([name, value], index) => (
          <div className="panel staff-stat-card" key={name}>
            <div className="staff-stat-label"><span>{name}</span><span className="staff-stat-icon"><DashboardIcon name={(['cases','overview','shield','administration','correspondence','correspondence'] as const)[index]}/></span></div>
            <strong>{value}</strong><small>{t(lang, 'ضمن نطاق فريقك', 'Dans le périmètre de votre équipe')}</small>
          </div>
        ))}
      </div>}
      {overview && <div className="staff-overview-grid">
        <section className="panel staff-category-summary"><div className="staff-section-heading"><h2>{t(lang, 'توزيع الشكايات', 'Répartition des dossiers')}</h2><span className="staff-subtle-label">{t(lang, 'حسب التصنيف', 'Par catégorie')}</span></div>
          {!stats.byCategory.length && <p className="muted">{t(lang, 'لا توجد ملفات بعد.', 'Aucun dossier pour le moment.')}</p>}
          {stats.byCategory.map(item => <div className="staff-category-bar" key={item.category}><div><span>{categoryLabel(item.category, lang)}</span><b>{item.total}</b></div><div className="staff-bar-track"><span style={{width: `${item.total / Math.max(stats.complaints, 1) * 100}%`}}/></div><small>{item.closed} {t(lang, 'مغلقة', 'clôturé(s)')}</small></div>)}
        </section>
        <section className="panel staff-priorities"><span className="staff-priority-icon"><DashboardIcon name="correspondence"/></span><h2>{t(lang, 'أولويات المتابعة', 'Priorités de suivi')}</h2><strong>{overdue.length}</strong><p>{t(lang, 'مراسلات تجاوزت أجل الرد', 'courrier(s) en attente après échéance')}</p><div className="staff-priority-note">{overdue.length ? t(lang, 'راجع قسم المراسلات لمواصلة المتابعة.', 'Consultez la correspondance pour organiser les relances.') : t(lang, 'لا توجد مراسلات متأخرة حاليا.', 'Aucune relance en retard pour le moment.')}</div></section>
      </div>}
      {(mode === 'correspondence' || mode === 'all') && <details className="panel staff-correspondence-list" open>
        <summary>
          {t(lang, 'متابعات متأخرة', 'Relances en retard')} · {overdue.length}
        </summary>
        {overdue.map((l) => (
          <button className="desk-row" key={l.id} onClick={() => navigate(page, l.complaintId)}>
            {l.recipient} · {dateLabel(l.deadline, lang)}
          </button>
        ))}
        {!overdue.length && <p className="muted">{t(lang, 'لا توجد مراسلات متأخرة. افتح ملفا من قسم الشكايات لإنشاء مراسلة أو تسجيل رد.', 'Aucun courrier en retard. Ouvrez un dossier pour enregistrer un courrier ou une réponse.')}</p>}
      </details>}
      {showCases && <section className="panel desk-table">
        <div className="staff-section-heading"><h2>{overview ? t(lang, 'آخر الملفات', 'Derniers dossiers') : t(lang, 'الملفات المتاحة', 'Dossiers accessibles')}</h2><span className="staff-subtle-label">{overview ? t(lang, 'آخر تحديث', 'Activité récente') : `${stats.complaints} ${t(lang, 'ملف', 'dossier(s)')}`}</span></div>
        {cases.length === 0 && <p>{t(lang, 'لا ملفات في هذه الصفحة', 'Aucun dossier sur cette page')}</p>}
        {(overview ? cases.slice(0, 5) : cases).map((c) => (
          <div key={c.id} style={{ display: 'flex', gap: 8 }}>
            {showAdvocacy && (
              <input
                type="checkbox"
                aria-label={t(lang, 'ضم', 'Grouper') + ' ' + c.trackingNumber}
                disabled={!c.categoryApproved || (!selected[c.id] && Object.keys(selected).length >= 100)}
                checked={!!selected[c.id]}
                onChange={(e) => {
                  const next = { ...selected }
                  if (e.target.checked) next[c.id] = c.trackingNumber
                  else delete next[c.id]
                  setSelected(next)
                }}
              />
            )}
            <button className="desk-row" onClick={() => navigate(page, c.id)}>
              <span>
                <bdi>{c.trackingNumber}</bdi> · {c.title}
                <small>
                  {categoryLabel(c.category, lang)} · {dateLabel(c.updatedAt, lang)}{' '}
                  {c.sensitive && t(lang, 'حساس', 'Confidentiel')}
                </small>
              </span>
              <span className="badge">{statusLabel(c.status, lang)}</span>
            </button>
          </div>
        ))}
        {!overview && <div className="actions">
          <button className="button secondary" disabled={page === 1} onClick={() => navigate(page - 1)}>
            {t(lang, 'السابق', 'Précédent')}
          </button>
          {page}
          <button
            className="button secondary"
            disabled={page * pageSize >= stats.complaints}
            onClick={() => navigate(page + 1)}
          >
            {t(lang, 'التالي', 'Suivant')}
          </button>
        </div>}
      </section>}
      {showAdvocacy && (
        <section className="panel">
          <h2>{t(lang, 'ملفات الترافع', 'Plaidoyer')}</h2>
          {groups.map((group) => (
            <details key={group.id}>
              <summary>
                {group.title} · {group.complaintIds.length}
              </summary>
              <p>{group.publicSummary}</p>
              <button
                className="button secondary"
                onClick={() =>
                  run(
                    () => download('/api/staff/advocacy/' + group.id + '/export', 'staff', 'advocacy.json'),
                    false,
                  )
                }
              >
                {t(lang, 'تصدير إحصاءات مجردة', 'Exporter les statistiques anonymisées')} · JSON
              </button>
            </details>
          ))}
          <p>
            {t(
              lang,
              'اختر الملفات المعتمدة من القائمة (1 إلى 100)',
              'Cochez 1 à 100 dossiers approuvés dans la liste',
            )}
          </p>
          {Object.entries(selected).map(([id, number]) => (
            <button
              key={id}
              className="button secondary"
              onClick={() => {
                const next = { ...selected }
                delete next[id]
                setSelected(next)
              }}
            >
              {number} ×
            </button>
          ))}
          {Object.keys(selected).length > 0 && (
            <Save
              name="advocacy"
              onSaved={() => setSelected({})}
              label={t(lang, 'تجميع الملفات', 'Grouper')}
              action={async (d) => {
                await staff('advocacy', {
                  title: d.get('title'),
                  publicSummary: d.get('publicSummary'),
                  complaintIds: Object.keys(selected),
                })
              }}
            >
              <TextInput name="title" label={t(lang, 'العنوان', 'Titre')} />
              <TextInput
                name="publicSummary"
                label={t(lang, 'ملخص خال من البيانات الشخصية', 'Résumé sans données personnelles')}
                multiline
                max={10000}
              />
            </Save>
          )}
        </section>
      )}
    </>
  )
}
