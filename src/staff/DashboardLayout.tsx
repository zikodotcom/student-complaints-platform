import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Role } from '../api'
import { t, type Lang } from '../ui'

export type DashboardSection = 'overview' | 'cases' | 'correspondence' | 'advocacy' | 'administration'
type IconName = DashboardSection | 'menu' | 'close' | 'refresh' | 'logout' | 'external' | 'shield'
export function DashboardIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    cases: 'M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 12h8M8 16h6',
    correspondence: 'M3 5h18v14H3zM3 6l9 7 9-7',
    advocacy: 'M4 13V8l13-4v13L4 13Zm0 0 2 7h4l-2-6M20 7v7',
    administration: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87',
    menu: 'M3 6h18M3 12h18M3 18h18', close: 'm6 6 12 12M6 18 18 6',
    refresh: 'M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-2l2 3M4 16l2 3a7 7 0 0 0 12-2',
    logout: 'M9 3H4v18h5M13 7l5 5-5 5M9 12h12',
    external: 'M14 3h7v7M10 14 21 3M10 3H3v18h18v-7',
    shield: 'm12 3 9 4v5c0 5-4 8-9 10-5-2-9-5-9-10V7l9-4Zm-4 9 3 3 5-6',
  }
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}

type Props = {
  lang: Lang; role: Role; username: string; section: DashboardSection; busy: boolean
  cases?: number; overdue?: number; groups?: number; caseTitle?: string
  onNavigate: (section: DashboardSection) => void; onRefresh: () => void; onLogout: () => void
  onLanguageChange?: (lang: Lang) => void; onPublic?: () => void; children: ReactNode
}
export default function DashboardLayout(props: Props) {
  const { lang, role, section, busy } = props
  const text = (ar: string, fr: string) => t(lang, ar, fr)
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches)
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  const close = () => { setOpen(false); window.requestAnimationFrame(() => menu.current?.focus()) }
  const labels: Record<DashboardSection, string> = {
    overview: text('لوحة التحكم', 'Vue d’ensemble'), cases: text('ملفات الشكايات', 'Dossiers'),
    correspondence: text('المراسلات', 'Correspondance'), advocacy: text('ملفات الترافع', 'Plaidoyer'),
    administration: text('الإدارة', 'Gestion'),
  }
  const subtitles: Record<DashboardSection, string> = {
    overview: text('نظرة على نشاط فريقك وأولويات المتابعة.', 'L’activité de votre équipe et les priorités de suivi.'),
    cases: text('راجع الملفات وتابع كل شكاية مع الفريق المختص.', 'Examinez et accompagnez les dossiers avec l’équipe compétente.'),
    correspondence: text('تابع المراسلات التي تجاوزت أجل الرد.', 'Retrouvez les courriers dont la réponse est attendue.'),
    advocacy: text('اجمع الملفات المعتمدة وتابع ملفات الترافع.', 'Regroupez les dossiers approuvés et suivez les plaidoyers.'),
    administration: text('إدارة الحسابات والفروع والمؤسسات ودليل الحقوق.', 'Comptes, antennes, établissements et guide étudiant.'),
  }
  const roleName = role === 'Platform' ? text('مسؤول المنصة', 'Administration de la plateforme')
    : role === 'Branch' ? text('مسؤول الفرع', 'Équipe locale') : text('اللجنة المركزية', 'Commission centrale')
  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)')
    const change = () => { setMobile(query.matches); setOpen(false) }
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (!mobile || !open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    sidebar.current?.querySelector<HTMLButtonElement>('nav button')?.focus()
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
      if (event.key === 'Tab') {
        const items = sidebar.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')
        if (!items?.length) return
        const first = items[0], last = items[items.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', key)
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', key) }
  }, [mobile, open])
  const items: DashboardSection[] = ['overview', 'cases', 'correspondence', ...(role === 'Central' ? ['advocacy' as const] : []), ...(role === 'Platform' ? ['administration' as const] : [])]
  const count = (item: DashboardSection) => item === 'cases' ? props.cases : item === 'correspondence' ? props.overdue : item === 'advocacy' ? props.groups : undefined
  return <div className="staff-dashboard">
    {mobile && open && <button className="staff-backdrop" aria-label={text('إغلاق القائمة', 'Fermer le menu')} onClick={close} tabIndex={-1}/>}
    <aside className="staff-sidebar" id="staff-sidebar" ref={sidebar} hidden={mobile && !open} aria-label={text('قائمة الإدارة', 'Navigation de gestion')}>
      <div className="staff-brand"><span className="staff-brand-icon"><DashboardIcon name="correspondence"/></span><div><b>{text('تواصل', 'Tawassol')}</b><small>{text('فضاء فريق المتابعة', 'Espace de gestion')}</small></div>{mobile && <button className="staff-icon-button" onClick={close} aria-label={text('إغلاق القائمة', 'Fermer le menu')}><DashboardIcon name="close"/></button>}</div>
      <div className="staff-nav-label">{text('مساحة العمل', 'ESPACE DE TRAVAIL')}</div>
      <nav aria-label={text('تنقل الفريق', 'Navigation de l’équipe')}>
        {items.map(item => <button key={item} className={'staff-nav-item'+(section === item ? ' active' : '')} aria-current={section === item ? 'page' : undefined} disabled={busy} data-testid={item === 'administration' ? 'admin' : 'nav-'+item} onClick={() => { props.onNavigate(item); if (mobile) close() }}><DashboardIcon name={item}/><span>{labels[item]}</span>{count(item) !== undefined && <b className="staff-nav-count">{count(item)}</b>}</button>)}
      </nav>
      <div className="staff-sidebar-bottom">
        <div className="staff-role-card"><DashboardIcon name="shield"/><p>{text('مواكبة مسؤولة', 'Un suivi responsable')}<small>{text('الإنصات، الجواب والمتابعة.', 'Écouter, répondre, accompagner.')}</small></p></div>
        <button className="staff-nav-item" onClick={props.onPublic}><DashboardIcon name="external"/><span>{text('بوابة الطلبة', 'Portail étudiant')}</span></button>
        <button className="staff-nav-item" data-testid="logout" onClick={props.onLogout}><DashboardIcon name="logout"/><span>{text('تسجيل الخروج', 'Déconnexion')}</span></button>
        <div className="staff-identity"><span>{props.username[0]?.toUpperCase() || 'T'}</span><div><b>{props.username}</b><small>{roleName}</small></div></div>
      </div>
    </aside>
    <div className="staff-main" inert={mobile && open}>
      <header className="staff-topbar"><div className="staff-breadcrumb"><button className="staff-icon-button staff-menu-toggle" ref={menu} onClick={() => setOpen(true)} aria-label={text('فتح القائمة', 'Ouvrir le menu')} aria-expanded={open} aria-controls="staff-sidebar"><DashboardIcon name="menu"/></button><span>{text('فضاء الفريق', 'Espace équipe')}</span><span aria-hidden="true">/</span><b>{labels[section]}</b></div><div className="staff-topbar-tools"><span className="staff-session-label"><i/>{roleName}</span><select className="staff-language" aria-label={text('اللغة', 'Langue')} value={lang} onChange={e => props.onLanguageChange?.(e.target.value as Lang)}><option value="ar">العربية</option><option value="fr">Français</option><option value="zgh">ⵜⴰⵎⴰⵣⵉⵖⵜ</option></select></div></header>
      <div className="staff-content"><div className="staff-page-heading"><div><div className="staff-eyebrow">{text('منظمة التجديد الطلابي', 'Organisation du Renouveau Étudiant')}</div><h1>{props.caseTitle || labels[section]}</h1><p>{props.caseTitle ? text('مراجعة الملف ومتابعته', 'Examen et suivi du dossier') : subtitles[section]}</p></div><button className="button secondary staff-refresh" disabled={busy} onClick={props.onRefresh}><DashboardIcon name="refresh"/>{text('تحديث', 'Actualiser')}</button></div>{props.children}</div>
    </div>
  </div>
}
