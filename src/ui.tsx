import type { ReactNode } from 'react'
import type { Category, Status } from './api'

export type Lang = 'ar' | 'fr' | 'zgh'
export const t = (lang: Lang, ar: string, fr: string, zgh?: string) => lang === 'ar' ? ar : lang === 'zgh' ? zgh ?? fr : fr
export const categoryOptions: Category[] = ['Academic', 'Administrative', 'Social', 'Infrastructure', 'Digital', 'Guidance', 'Rights']
const categories: Record<Category, [string, string, string]> = {
  Academic: ['بيداغوجي', 'Pédagogie', 'ⴰⵙⵍⵎⴷ'], Administrative: ['إداري', 'Administration', 'ⵜⴰⴷⴱⵍⴰ'],
  Social: ['اجتماعي', 'Vie étudiante', 'ⵜⵓⴷⵔⵜ ⵏ ⵉⵏⵍⵎⴰⴷⵏ'], Infrastructure: ['بنية تحتية', 'Infrastructures', 'ⵜⴰⵙⴷⴷⵉⵜ'],
  Digital: ['خدمات رقمية', 'Services numériques', 'ⵜⵉⵏⴰⴼⵓⵜⵉⵏ ⵜⵉⵎⴹⵉⵏⵉⵏ'], Guidance: ['توجيه وإدماج', 'Orientation et insertion', 'ⴰⵙⵏⵉⵍ ⴷ ⵓⵙⵙⵉⴷⴼ'],
  Rights: ['حقوق وكرامة', 'Droits et dignité', 'ⵉⵣⵔⴼⴰⵏ ⴷ ⵡⴰⵏⵓ']
}
const statuses: Record<Status, [string, string]> = {
  Open: ['ملف مفتوح', 'Dossier ouvert'], Review: ['قيد المراجعة', 'En cours d’examen'], Info: ['نحتاج معطيات إضافية', 'Informations requises'],
  Branch: ['لدى الفرع', 'Transmis à la section'], Central: ['لدى اللجنة المركزية', 'Commission centrale'], Wait: ['في انتظار رد الجهة', 'En attente de réponse'],
  Exec: ['لدى اللجنة التنفيذية', 'Comité exécutif'], Mps: ['لدى البرلمانيين', 'Parlementaires'], Call: ['انتظر اتصالا منا', 'Appel prévu'], Closed: ['مغلق', 'Dossier fermé']
}
export const categoryLabel = (category: Category, lang: Lang) => t(lang, ...(categories[category] ?? [category, category, category]))
export const statusLabel = (status: Status, lang: Lang) => t(lang, ...(statuses[status] ?? [status, status]))
export const dateLabel = (value: string, lang: Lang) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-MA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}
export function Notice({ error = false, children }: { error?: boolean; children: ReactNode }) {
  return <p className={error ? 'error callout' : 'callout'} role={error ? 'alert' : 'status'}>{children}</p>
}
export function PageHead({ title, subtitle }: { title: string; subtitle?: string }) {
  return <header className="page-intro"><div className="eyebrow"><span />Tawassol</div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</header>
}
