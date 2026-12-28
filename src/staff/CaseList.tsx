import { useEffect, useState } from 'react'
import { request, type StaffComplaint, type Category } from '../api'
import { categoryLabel, categoryOptions, dateLabel, statusLabel, t } from '../ui'
import { useDesk } from './shared'
import { DashboardIcon } from './DashboardLayout'

type Bucket = 'all' | 'active' | 'waiting' | 'closed'
export type CaseFilters = { q: string; bucket: Bucket; category: Category | ''; institutionId: string; page: number }
export const initialCaseFilters: CaseFilters = { q: '', bucket: 'all', category: '', institutionId: '', page: 1 }
type Item = Pick<StaffComplaint, 'id' | 'trackingNumber' | 'title' | 'category' | 'institutionId' | 'status' | 'sensitive' | 'ownerId' | 'updatedAt' | 'createdAt' | 'categoryApproved'>
type Result = { items: Item[]; total: number; page: number; pageSize: number; counts: Record<Bucket, number> }
type Props = { filters: CaseFilters; onFiltersChange: (filters: CaseFilters) => void; onOpen: (id: string) => void; refreshKey: unknown }

export default function CaseList({ filters, onFiltersChange, onOpen, refreshKey }: Props) {
  const { lang, institutions, members } = useDesk()
  const text = (ar: string, fr: string) => t(lang, ar, fr)
  const [data, setData] = useState<Result>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const buckets: Bucket[] = ['all', 'active', 'waiting', 'closed']
  const labels: Record<Bucket, string> = { all: text('الكل', 'Tous'), active: text('جارية', 'En cours'), waiting: text('بانتظار رد', 'En attente'), closed: text('مغلقة', 'Clôturés') }
  const changed = (next: Partial<CaseFilters>) => onFiltersChange({ ...filters, ...next, page: 1 })
  const filtered = !!(filters.q || filters.category || filters.institutionId || filters.bucket !== 'all')
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    const timer = window.setTimeout(async () => {
      try {
        const result = await request<Result>('/api/staff/complaints/search', { principal: 'staff', method: 'POST', signal: controller.signal,
          body: { ...filters, category: filters.category || null, institutionId: filters.institutionId || null, pageSize: 15 } })
        if (controller.signal.aborted) return
        const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize))
        if (filters.page > lastPage) { onFiltersChange({ ...filters, page: lastPage }); return }
        setData(result)
      } catch (reason) { if (!controller.signal.aborted) setError((reason as Error).message) }
      finally { if (!controller.signal.aborted) setLoading(false) }
    }, 250)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [filters, attempt, refreshKey])
  return <section className="panel case-list-panel desk-table">
    <div className="case-buckets" role="group" aria-label={text('تصفية حسب حالة الملف', 'Filtrer par état du dossier')}>
      {buckets.map(bucket => <button key={bucket} type="button" aria-pressed={filters.bucket === bucket} data-testid={'case-bucket-' + bucket} onClick={() => changed({ bucket })}><span>{labels[bucket]}</span><b>{loading ? '—' : data?.counts[bucket] ?? 0}</b></button>)}
    </div>
    <div className="case-search-tools">
      <label className="admin-search case-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg><input type="search" maxLength={120} value={filters.q} aria-label={text('البحث عن شكاية', 'Rechercher un dossier')} placeholder={text('رقم التتبع أو عنوان الشكاية…', 'Numéro de suivi ou titre…')} onChange={event => changed({ q: event.target.value })}/></label>
      <select aria-label={text('تصنيف الشكاية', 'Catégorie du dossier')} value={filters.category} onChange={event => changed({ category: event.target.value as Category | '' })}><option value="">{text('كل الأصناف', 'Toutes les catégories')}</option>{categoryOptions.map(category => <option key={category} value={category}>{categoryLabel(category, lang)}</option>)}</select>
      <select aria-label={text('المؤسسة', 'Établissement')} value={filters.institutionId} onChange={event => changed({ institutionId: event.target.value })}><option value="">{text('كل المؤسسات', 'Tous les établissements')}</option>{institutions.map(institution => <option key={institution.id} value={institution.id}>{institution.name}</option>)}</select>
      {filtered && <button className="admin-text-action" type="button" onClick={() => onFiltersChange(initialCaseFilters)}>{text('مسح التصفية', 'Réinitialiser')}</button>}
    </div>
    <div className="case-results-heading"><h2>{text('ملفات الشكايات', 'Dossiers accessibles')}</h2><span aria-live="polite">{loading ? text('جار البحث…', 'Recherche…') : `${data?.total ?? 0} ${text('ملف', 'dossier(s)')}`}</span></div>
    {error ? <div className="case-empty" role="alert"><p>{error}</p><button className="button secondary" type="button" onClick={() => setAttempt(attempt + 1)}>{text('إعادة المحاولة', 'Réessayer')}</button></div> : loading ? <div className="case-list-loading" role="status">{text('جار تحميل الملفات…', 'Chargement des dossiers…')}</div> : data && <>
      {!!data.items.length && <div className="case-table-head case-table-grid" aria-hidden="true"><span>{text('الشكاية', 'Dossier')}</span><span>{text('المؤسسة والتصنيف', 'Établissement et catégorie')}</span><span>{text('الحالة', 'Statut')}</span><span>{text('آخر تحديث', 'Dernière activité')}</span><span/></div>}
      <ul className="case-records">{data.items.map(item => {
        const institution = institutions.find(value => value.id === item.institutionId)
        const owner = members.find(value => value.id === item.ownerId)
        return <li key={item.id}><button className="case-record case-table-grid" type="button" onClick={() => onOpen(item.id)}>
          <span className="case-record-identity"><span className="case-file-icon"><DashboardIcon name="cases"/></span><span><span className="case-tracking mono" dir="ltr">{item.trackingNumber}</span><b>{item.title}</b><small>{owner?.username || (item.ownerId ? text('مسؤول غير متاح', 'Responsable indisponible') : text('بانتظار التعيين', 'Affectation en attente'))}</small></span></span>
          <span className="case-record-institution"><b>{institution?.name || '—'}</b><small>{categoryLabel(item.category, lang)}</small></span>
          <span className="case-record-state"><span className={'case-status case-status-' + item.status.toLowerCase()}>{statusLabel(item.status, lang)}</span>{item.sensitive && <small className="case-sensitive"><DashboardIcon name="shield"/>{text('وصول مقيّد', 'Accès restreint')}</small>}</span>
          <time dateTime={item.updatedAt} className="case-record-date">{dateLabel(item.updatedAt, lang)}</time>
          <span className="case-open-label">{text('فتح', 'Ouvrir')} <span aria-hidden="true">{lang === 'ar' ? '←' : '→'}</span></span>
        </button></li>
      })}</ul>
      {!data.items.length && <div className="case-empty"><span className="admin-record-icon"><DashboardIcon name="cases"/></span><h3>{filtered ? text('لا توجد ملفات مطابقة', 'Aucun dossier correspondant') : text('لا توجد شكايات بعد', 'Aucun dossier pour le moment')}</h3><p>{filtered ? text('جرّب كلمة أخرى أو غيّر خيارات التصفية.', 'Essayez un autre terme ou ajustez les filtres.') : text('ستظهر الملفات المتاحة لفريقك هنا.', 'Les dossiers accessibles à votre équipe apparaîtront ici.')}</p>{filtered && <button className="admin-text-action" type="button" onClick={() => onFiltersChange(initialCaseFilters)}>{text('عرض كل الملفات', 'Voir tous les dossiers')}</button>}</div>}
      <footer className="case-pagination"><span>{data.total ? `${(data.page - 1) * data.pageSize + 1}–${Math.min(data.page * data.pageSize, data.total)}` : '0'} {text('من', 'sur')} {data.total}</span><div><button className="button secondary" type="button" disabled={data.page === 1} onClick={() => onFiltersChange({ ...filters, page: data.page - 1 })}>{text('السابق', 'Précédent')}</button><span>{data.page} / {Math.max(1, Math.ceil(data.total / data.pageSize))}</span><button className="button secondary" type="button" disabled={data.page * data.pageSize >= data.total} onClick={() => onFiltersChange({ ...filters, page: data.page + 1 })}>{text('التالي', 'Suivant')}</button></div></footer>
    </>}
  </section>
}
