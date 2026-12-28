import { useState, type KeyboardEvent } from 'react'
import { t } from '../ui'
import { staff, useDesk } from './shared'
import { DashboardIcon } from './DashboardLayout'
import AdminEditor, { staffRoleLabel, type Editor } from './AdminEditor'
import type { GuideArticle, DirectoryUser, Role } from '../api'

type Tab = 'users' | 'branches' | 'institutions' | 'guide'
const tabs: Tab[] = ['users', 'branches', 'institutions', 'guide']
export default function Administration({ users, self, articles }: {
  articles: GuideArticle[]; users: DirectoryUser[]; self: string
}) {
  const { lang, branches, institutions, busy, run } = useDesk()
  const text = (ar: string, fr: string) => t(lang, ar, fr)
  const [tab, setTab] = useState<Tab>('users')
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<Role | ''>('')
  const [limit, setLimit] = useState(10)
  const [editor, setEditor] = useState<Editor | null>(null)
  const labels: Record<Tab, string> = { users: text('الفريق', 'Équipe'), branches: text('الفروع', 'Antennes'), institutions: text('المؤسسات', 'Établissements'), guide: text('الدليل', 'Guide étudiant') }
  const descriptions: Record<Tab, string> = {
    users: text('أعضاء الفريق ومهامهم وصلاحية دخولهم.', 'Les membres de votre équipe, leurs missions et leurs accès.'),
    branches: text('الفروع التي تتولى المتابعة المحلية للشكايات.', 'Les antennes chargées du suivi local des plaintes.'),
    institutions: text('المؤسسات المتاحة للطلبة عند تقديم الشكايات.', 'Les établissements proposés aux étudiants lors du dépôt.'),
    guide: text('المقالات المنشورة للطلبة والمسودات التي تعملون عليها.', 'Les articles publiés pour les étudiants et vos brouillons.'),
  }
  const addLabels: Record<Tab, string> = { users: text('إضافة عضو', 'Ajouter un membre'), branches: text('إضافة فرع', 'Ajouter une antenne'), institutions: text('إضافة مؤسسة', 'Ajouter un établissement'), guide: text('مقال جديد', 'Nouvel article') }
  const icon: Record<Tab, 'administration' | 'overview' | 'cases'> = { users: 'administration', branches: 'overview', institutions: 'overview', guide: 'cases' }
  const counts = { users: users.length, branches: branches.length, institutions: institutions.length, guide: articles.length }
  const branchName = (id: string | null) => branches.find(branch => branch.id === id)?.name || text('بدون فرع', 'Sans antenne')
  const languageName = (code: string) => code === 'ar' ? 'العربية' : code === 'fr' ? 'Français' : 'ⵜⴰⵎⴰⵣⵉⵖⵜ'
  const match = (...values: (string | null | undefined)[]) => values.join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  const team = users.filter(user => (!role || role === user.role) && match(user.username, staffRoleLabel(user.role, lang), branchName(user.branchId)))
    .sort((a, b) => Number(b.id === self) - Number(a.id === self) || Number(b.isActive) - Number(a.isActive) || a.username.localeCompare(b.username))
  const offices = branches.filter(branch => match(branch.name)).sort((a, b) => a.name.localeCompare(b.name))
  const schools = institutions.filter(institution => match(institution.name, institution.university, branchName(institution.branchId))).sort((a, b) => a.name.localeCompare(b.name))
  const guide = articles.filter(article => match(article.title, article.body, languageName(article.language))).sort((a, b) => a.title.localeCompare(b.title))
  const total = tab === 'users' ? team.length : tab === 'branches' ? offices.length : tab === 'institutions' ? schools.length : guide.length
  function changeTab(next: Tab) { setTab(next); setQuery(''); setRole(''); setLimit(10) }
  function keyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number
    if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') next = (index + (event.key === 'ArrowRight' ? 1 : -1) * (lang === 'ar' ? -1 : 1) + tabs.length) % tabs.length
    else return
    event.preventDefault(); changeTab(tabs[next]); document.getElementById('admin-tab-' + tabs[next])?.focus()
  }
  function create() {
    const kind = tab === 'users' ? 'user' : tab === 'branches' ? 'branch' : tab === 'institutions' ? 'institution' : 'article'
    setEditor({ kind, id: crypto.randomUUID() })
  }
  return <div className="admin-management">
    <div className="admin-tabs" role="tablist" aria-label={text('أقسام الإدارة', 'Rubriques de gestion')}>
      {tabs.map((item, index) => <button key={item} id={'admin-tab-' + item} type="button" role="tab" aria-selected={tab === item} aria-controls={'admin-panel-' + item} tabIndex={tab === item ? 0 : -1} onClick={() => changeTab(item)} onKeyDown={event => keyboard(event, index)}><DashboardIcon name={icon[item]}/><span>{labels[item]}</span><b>{counts[item]}</b></button>)}
    </div>
    <section className="panel admin-record-panel" role="tabpanel" id={'admin-panel-' + tab} aria-labelledby={'admin-tab-' + tab}>
      <header className="admin-section-header"><div><h2>{labels[tab]}</h2><p>{descriptions[tab]}</p></div><button className="button primary" type="button" data-testid={'add-' + tab} onClick={create}><span aria-hidden="true">+</span>{addLabels[tab]}</button></header>
      <div className="admin-toolbar"><label className="admin-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg><input type="search" aria-label={text('بحث في', 'Rechercher dans') + ' ' + labels[tab]} placeholder={text('بحث في', 'Rechercher dans') + ' ' + labels[tab] + '…'} value={query} onChange={event => { setQuery(event.target.value); setLimit(10) }}/></label>
        {tab === 'users' && <select className="admin-role-filter" aria-label={text('تصفية حسب المهمة', 'Filtrer par mission')} value={role} onChange={event => { setRole(event.target.value as Role | ''); setLimit(10) }}><option value="">{text('كل المهام', 'Toutes les missions')}</option>{(['Platform', 'Branch', 'Central'] as const).map(value => <option key={value} value={value}>{staffRoleLabel(value, lang)}</option>)}</select>}
      </div>
      <div className="admin-record-list" data-testid="admin-record-list">
        {tab === 'users' && <>
          {!!total && <div className="admin-list-head admin-user-grid" aria-hidden="true"><span>{text('العضو', 'Membre')}</span><span>{text('المهمة والفرع', 'Mission et antenne')}</span><span>{text('حالة الحساب', 'État du compte')}</span></div>}
          <ul>{team.slice(0, limit).map(user => <li key={user.id} className={'admin-record admin-user-grid'+(!user.isActive ? ' admin-inactive' : '')}>
            <div className="admin-user-identity"><span className="admin-avatar">{user.username[0].toUpperCase()}</span><div><b dir="ltr">{user.username}</b>{user.id === self && <small>{text('حسابك', 'Votre compte')}</small>}</div></div>
            <div className="admin-user-role"><b>{staffRoleLabel(user.role, lang)}</b><small>{user.role === 'Branch' ? branchName(user.branchId) : text('الفريق الوطني', 'Équipe nationale')}</small></div>
            <div className="admin-user-actions"><span className={'admin-status '+(user.isActive ? 'is-active' : 'is-inactive')}><i/>{user.isActive ? text('نشط', 'Actif') : text('موقوف', 'Suspendu')}</span>{user.id !== self && <button type="button" className={'admin-text-action'+(user.isActive ? ' is-danger' : '')} aria-label={(user.isActive ? text('إيقاف حساب', 'Désactiver le compte') : text('تفعيل حساب', 'Activer le compte')) + ' ' + user.username} onClick={() => run(() => staff('users/' + user.id + '/active', { isActive: !user.isActive }, 'PUT'))}>{user.isActive ? text('إيقاف', 'Désactiver') : text('تفعيل', 'Activer')}</button>}</div>
          </li>)}</ul>
        </>}
        {tab === 'branches' && <ul>{offices.slice(0, limit).map(branch => <li key={branch.id} className="admin-record admin-branch-row"><div className="admin-record-title"><span className="admin-record-icon"><DashboardIcon name="overview"/></span><b>{branch.name}</b></div><div className="admin-branch-counts"><span><b>{institutions.filter(institution => institution.branchId === branch.id).length}</b>{text('مؤسسة', 'établissement(s)')}</span><span><b>{users.filter(user => user.branchId === branch.id).length}</b>{text('أعضاء الفريق', 'membre(s)')}</span></div></li>)}</ul>}
        {tab === 'institutions' && <ul>{schools.slice(0, limit).map(institution => <li key={institution.id} className="admin-record admin-institution-row"><div className="admin-record-title"><span className="admin-record-icon"><DashboardIcon name="overview"/></span><div><b>{institution.name}</b><small>{institution.university}</small></div></div><span className="admin-branch-label">{branchName(institution.branchId)}</span></li>)}</ul>}
        {tab === 'guide' && <ul>{guide.slice(0, limit).map(article => <li key={article.id} className="admin-record admin-article-row"><div className="admin-article-copy"><div className="admin-article-meta"><span>{languageName(article.language)}</span><span className={'admin-status '+(article.published ? 'is-active' : 'is-draft')}>{article.published ? text('منشور', 'Publié') : text('مسودة', 'Brouillon')}</span></div><b>{article.title}</b><p>{article.body.slice(0, 130)}{article.body.length > 130 ? '…' : ''}</p></div><button className="button secondary" type="button" data-testid={'edit-article-' + article.id} onClick={() => setEditor({ kind: 'article', id: article.id, article })}>{text('تعديل', 'Modifier')}</button></li>)}</ul>}
        {!total && <div className="admin-empty"><span className="admin-record-icon"><DashboardIcon name={icon[tab]}/></span><h3>{query || role ? text('لا توجد نتائج', 'Aucun résultat') : text('لا توجد سجلات بعد', 'Aucun élément pour le moment')}</h3><p>{query || role ? text('جرّب كلمة أخرى أو غيّر التصفية.', 'Essayez un autre terme ou une autre mission.') : text('استخدم زر الإضافة للبدء.', 'Utilisez le bouton d’ajout pour commencer.')}</p>{(query || role) && <button type="button" className="admin-text-action" onClick={() => { setQuery(''); setRole('') }}>{text('مسح البحث', 'Effacer la recherche')}</button>}</div>}
      </div>
      <footer className="admin-list-footer"><span>{Math.min(total, limit)} {text('من', 'sur')} {total}</span>{total > limit && <button type="button" className="button secondary" onClick={() => setLimit(limit + 10)}>{text('عرض المزيد', 'Afficher plus')}</button>}</footer>
    </section>
    {tabs.filter(item => item !== tab).map(item => <div key={item} role="tabpanel" id={'admin-panel-' + item} aria-labelledby={'admin-tab-' + item} hidden/>)}
    {editor && <AdminEditor key={editor.id} editor={editor} onDismiss={() => setEditor(null)}/>}
    {busy && <span className="admin-sr-only">{text('جار التحديث', 'Mise à jour en cours')}</span>}
  </div>
}
