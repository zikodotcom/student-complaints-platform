import { useState, useEffect, useRef } from 'react'
import {
  ApiError,
  sessionStore,
  useSession,
  request,
  type Session,
  type StaffComplaint,
  type Indicators,
  type Correspondence,
  type DirectoryUser,
  type Branch,
  type Institution,
  type Attachment,
  type CaseDetail,
  type GuideArticle,
} from './api'
import { PageHead, Field, t, Notice, type Lang } from './ui'
import Administration from './staff/Administration'
import Details, { type FileView, type AuditEntry } from './staff/Details'
import { type LetterRow } from './staff/Letters'
import Queue, { type Group } from './staff/Queue'
import { DeskContext, staff } from './staff/shared'
import DashboardLayout, { type DashboardSection } from './staff/DashboardLayout'
import CaseList, { initialCaseFilters, type CaseFilters } from './staff/CaseList'

type Props = { lang: Lang; onLanguageChange?: (lang: Lang) => void; onPublic?: () => void }
export default function StaffDesk(props: Props) {
  const session = useSession('staff')
  return session?.user
    ? <Workspace {...props} key={session.token} user={session.user} token={session.token}/>
    : <><PageHead title={t(props.lang, 'فضاء الفريق', 'Espace équipe')}/><Login lang={props.lang}/></>
}

function Login({ lang }: { lang: Lang }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  return (
    <form
      className="panel receipt"
      data-testid="login"
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        const data = new FormData(e.currentTarget)
        const abort = new AbortController()
        controller.current = abort
        setBusy(true)
        setError('')
        try {
          const session = await request<Session>('/api/staff/sessions', {
            method: 'POST',
            signal: abort.signal,
            body: {
              username: String(data.get('username')).trim(),
              password: data.get('password'),
            },
          })
          if (!abort.signal.aborted) sessionStore.set('staff', session)
        } catch (err) {
          if (!abort.signal.aborted) setError(String((err as Error).message))
        } finally {
          if (!abort.signal.aborted) setBusy(false)
        }
      }}
    >
      <Field label={t(lang, 'اسم المستخدم', 'Identifiant')}>
        <input required name="username" autoComplete="username" dir="ltr" />
      </Field>
      <Field label={t(lang, 'كلمة المرور', 'Mot de passe')}>
        <input required type="password" name="password" autoComplete="current-password" dir="ltr" />
      </Field>
      {error && <Notice error>{error}</Notice>}
      <button className="button primary" disabled={busy}>
        {t(lang, 'دخول', 'Connexion')}
      </button>
    </form>
  )
}

const pageSize = 20
async function dashboard(
  page: number,
  admin: boolean,
  central: boolean,
  previous?: { members: DirectoryUser[]; institutions: Institution[]; branches: Branch[] },
) {
  const [cases, stats, overdue, members, institutions, branches, users, articles, groups] = await Promise.all(
    [
      staff<StaffComplaint[]>('complaints?page=' + page + '&pageSize=' + pageSize),
      staff<Indicators>('indicators'),
      staff<Correspondence[]>('correspondence/overdue'),
      previous?.members ?? staff<DirectoryUser[]>('directory'),
      previous?.institutions ?? request<Institution[]>('/api/institutions'),
      previous?.branches ?? staff<Branch[]>('branches'),
      admin ? staff<DirectoryUser[]>('users') : [],
      admin ? staff<GuideArticle[]>('guide') : [],
      central ? staff<Group[]>('advocacy') : [],
    ],
  )
  return { page, cases, stats, overdue, members, institutions, branches, users, articles, groups }
}

async function openCase(
  id: string,
  platform: boolean,
  current: () => boolean,
): Promise<FileView | undefined> {
  const path = 'complaints/' + id
  const detail = await staff<CaseDetail>(path)
  if (!current()) return
  const [attachments, letters, audit] = await Promise.all([
    staff<Attachment[]>(path + '/attachments'),
    staff<LetterRow[]>(path + '/correspondence'),
    platform ? staff<AuditEntry[]>(path + '/audit') : undefined,
  ])
  return { detail, letters, attachments, audit }
}

function Workspace({ lang, user, token, onLanguageChange, onPublic }: Props & { user: NonNullable<Session['user']>; token: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof dashboard>>>()
  const [file, setFile] = useState<FileView>()
  const [admin, setAdmin] = useState(false)
  const [section, setSection] = useState<DashboardSection>('overview')
  const [caseFilters, setCaseFilters] = useState<CaseFilters>(initialCaseFilters)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const generation = useRef(0)
  const locked = useRef(false)
  const role = user.role
  const page = data?.page ?? 1
  const id = file?.detail.complaint.id
  async function load(current: () => boolean, caseId?: string, p = page, manage = admin, reuse = false) {
    let failure: unknown
    let nextFile: FileView | undefined
    if (caseId) {
      try {
        nextFile = await openCase(caseId, role === 'Platform', current)
      } catch (err) {
        if (!id || !(err instanceof ApiError && [403, 404].includes(err.status))) failure = err
      }
    }
    if (!current()) return
    setFile(nextFile)
    const snapshot = await dashboard(p, manage, role === 'Central', reuse ? data : undefined)
    if (!current()) return
    setData(snapshot)
    setAdmin(manage)
    if (failure) throw failure
  }

  async function run(action: (current: () => boolean) => Promise<unknown>, reload = true) {
    if (locked.current) return
    const ticket = ++generation.current
    const current = () => generation.current === ticket && sessionStore.get('staff')?.token === token
    if (!current()) return
    locked.current = true
    setBusy(true)
    setSaved(false)
    setError('')
    try {
      await action(current)
      if (reload && current()) {
        setSaved(true)
        await load(current, id, page, admin, !admin)
      }
    } catch (err) {
      if (!current()) return
      setError((err as Error).message)
      if (err instanceof ApiError && [409, 403, 404].includes(err.status)) {
        try {
          await load(current, id)
          if (current() && err.status === 409 && id)
            setError(
              t(
                lang,
                'تغير الملف. تم تحميل آخر نسخة، راجعها قبل إعادة المحاولة.',
                'Le dossier a changé. Vérifiez la version actualisée avant de réessayer.',
              ),
            )
        } catch {
          if (current()) {
            setFile(undefined)
            setData(undefined)
          }
        }
      }
    } finally {
      if (current()) {
        locked.current = false
        setBusy(false)
      }
    }
  }
  useEffect(() => {
    void run((current) => load(current), false)
    return () => {
      generation.current++
      locked.current = false
    }
  }, [])

  function navigate(next: DashboardSection) {
    void run(async current => {
      await load(current, undefined, 1, next === 'administration', false)
      if (current()) setSection(next)
    }, false)
  }
  function viewCase(p: number, selected?: string) {
    void run(async current => {
      await load(current, selected, p, false, true)
      if (current() && selected) setSection('cases')
    }, false)
  }
  const username = data?.members.find(member => member.id === user.id)?.username || 'Tawassol'
  return <DashboardLayout lang={lang} role={role} username={username} section={section} busy={busy}
    cases={data?.stats.complaints} overdue={data?.overdue.length} groups={role === 'Central' ? data?.groups.length : undefined}
    caseTitle={file?.detail.complaint.title} onNavigate={navigate} onLanguageChange={onLanguageChange} onPublic={onPublic}
    onRefresh={() => run(current => load(current, id), false)} onLogout={() => {
      void request('/api/sessions/logout', { principal: 'staff', method: 'POST' }).catch(() => {})
      sessionStore.clear('staff')
    }}>
    <div className="staff-notifications" aria-live="polite">
      {busy && <p className="staff-loading" role="status">{t(lang, 'جار التحميل…', 'Chargement…')}</p>}
      {saved && <Notice>{t(lang, 'تم الحفظ', 'Enregistré')}</Notice>}
      {error && <Notice error>{error}</Notice>}
    </div>
    {data && <DeskContext.Provider value={{ lang, role, busy, run, members: data.members, branches: data.branches, institutions: data.institutions }}>
      <fieldset disabled={busy} className="staff-workspace">
        {admin ? <Administration users={data.users} self={user.id} articles={data.articles}/> : file ? <>
          <button className="button secondary staff-back-to-list" onClick={() => {
            setFile(undefined); setError(''); setSaved(false)
          }}>{t(lang, 'العودة للقائمة', 'Retour aux dossiers')}</button>
          <Details {...file} key={file.detail.complaint.id}/>
        </> : section === 'cases' ? <CaseList filters={caseFilters} onFiltersChange={setCaseFilters} onOpen={selected => viewCase(1, selected)} refreshKey={data}/>
          : <Queue {...data} mode={section === 'administration' ? 'overview' : section} pageSize={pageSize} navigate={viewCase}/>}
      </fieldset>
    </DeskContext.Provider>}
    {!data && !busy && error && <button className="button secondary" onClick={() => run(current => load(current), false)}>{t(lang, 'إعادة المحاولة', 'Réessayer')}</button>}
  </DashboardLayout>
}
