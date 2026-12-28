import { useSyncExternalStore } from 'react'

export type Category = 'Academic' | 'Administrative' | 'Social' | 'Infrastructure' | 'Digital' | 'Guidance' | 'Rights'
export type Status = 'Open' | 'Review' | 'Info' | 'Branch' | 'Central' | 'Wait' | 'Exec' | 'Mps' | 'Call' | 'Closed'
export type Role = 'Platform' | 'Branch' | 'Central'
export type Principal = 'student' | 'staff'
export interface Institution { id: string; name: string; university: string; branchId: string | null }
export interface Branch { id: string; name: string }
export interface DirectoryUser { id: string; username: string; role: Role; branchId: string | null; isActive: boolean }
export interface Session {
  token: string; expiresAt: string; idleTimeoutSeconds: number
  user?: { id: string; role: Role; branchId: string | null }
}
export interface Receipt { trackingNumber: string; recoveryAvailable: boolean; warning: string; disclaimer: string }
export interface Consents { branch: boolean; administration: boolean; parliament: boolean; mediator: boolean }
export interface Attachment { id: string; contentType: string; length: number; createdAt: string; originalName?: string }
export interface GuideArticle { id: string; language: string; title: string; body: string; published: boolean }
export interface StudentComplaint {
  trackingNumber: string; category: Category; institutionId: string; title: string; description: string; status: Status
  legalAnswer: string | null; createdAt: string; updatedAt: string; consents: Consents; sensitive: boolean
  messages: { body: string; fromStudent: boolean; createdAt: string }[]
  history: { to: Status; message: string | null; createdAt: string }[]
}
export interface StaffComplaint {
  id: string; trackingNumber: string; category: Category; institutionId: string; title: string; description: string
  name: string | null; phone: string | null; sensitive: boolean; consentBranch: boolean; consentAdministration: boolean
  consentParliament: boolean; consentMediator: boolean; status: Status; categoryApproved: boolean; legalAnswer: string | null
  ownerId: string | null; deputyId: string | null; branchId: string | null; isEscalated: boolean
  createdAt: string; updatedAt: string; version: string; sensitiveAccessIds: string[]
}
export interface CaseDetail {
  complaint: StaffComplaint
  messages: { id: string; body: string; isInternal: boolean; authorId: string | null; createdAt: string }[]
  history: { id: string; from: Status | null; to: Status; actorId: string | null; message: string | null; createdAt: string }[]
}
export interface Correspondence {
  id: string; complaintId: string; recipient: string; body: string; destination: 'Administration' | 'Parliament' | 'Mediator'
  deadline: string; reply: string | null; repliedAt: string | null; createdAt: string; shareIdentity: boolean; shareDocuments: boolean
}
export interface Indicators {
  complaints: number; legallyAnswered: number; closed: number; institutions: number; letters: number; lettersAnswered: number
  byCategory: { category: Category; total: number; closed: number }[]
}

// Memory only: reloading the page requires authentication again.
const sessions: Record<Principal, Session | null> = { student: null, staff: null }
const deadlines: Record<Principal, number> = { student: 0, staff: 0 }
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(listener => listener())
const touch = (principal: Principal, session: Session) => {
  deadlines[principal] = Math.min(Date.parse(session.expiresAt), Date.now() + session.idleTimeoutSeconds * 1000)
}
export const sessionStore = {
  get(principal: Principal): Session | null {
    const session = sessions[principal]
    if (session && Date.now() >= deadlines[principal]) { this.clear(principal); return null }
    return session
  },
  set(principal: Principal, session: Session) { sessions[principal] = session; touch(principal, session); emit() },
  clear(principal: Principal) {
    if (!sessions[principal]) return
    sessions[principal] = null; deadlines[principal] = 0; emit()
  },
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
}
if (typeof window !== 'undefined') window.setInterval(() => {
  for (const principal of ['student', 'staff'] as const) sessionStore.get(principal)
}, 1000)
export function useSession(principal: Principal) {
  // Snapshot reads must stay pure; the timer and transport perform expiration.
  return useSyncExternalStore(sessionStore.subscribe, () => sessions[principal], () => null)
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); this.name = 'ApiError' }
}
interface RequestOptions { method?: string; body?: unknown; principal?: Principal; signal?: AbortSignal }
const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

async function send(path: string, options: RequestOptions, rawBody?: Blob): Promise<Response> {
  if (!/^\/(api|health)\//.test(path)) throw new ApiError(0, 'Invalid API path')
  const session = options.principal ? sessionStore.get(options.principal) : null
  if (options.principal && !session) throw new ApiError(401, 'انتهت جلسة الدخول. / Session expirée.')
  const headers = new Headers()
  if (session) headers.set('Authorization', `Bearer ${session.token}`)
  if (rawBody) headers.set('Content-Type', rawBody.type || 'application/pdf')
  else if (options.body !== undefined) headers.set('Content-Type', 'application/json')
  let response: Response
  try {
    response = await fetch(base + path, {
      method: options.method ?? (options.body !== undefined || rawBody ? 'POST' : 'GET'),
      headers, body: rawBody ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(45000)]) : AbortSignal.timeout(45000),
      credentials: 'omit', cache: 'no-store', redirect: 'error'
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError(0, 'تعذر الاتصال بالخادم. تحقق من الاتصال وأعد المحاولة. / Serveur inaccessible. Réessayez.')
  }
  // A response from an older session cannot expire or refresh a replacement login.
  const stillCurrent = options.principal && sessions[options.principal]?.token === session?.token
  if (!response.ok) {
    if (response.status === 401 && stillCurrent) sessionStore.clear(options.principal!)
    const problem = await response.json().catch(() => null) as { title?: string; detail?: string; errors?: Record<string, string[]> } | null
    const validation = problem?.errors ? Object.values(problem.errors).flat().join(' ') : ''
    const fallback = response.status === 429 ? 'طلبات كثيرة. انتظر دقيقة وأعد المحاولة. / Trop de requêtes. Réessayez dans une minute.'
      : response.status === 401 ? 'تعذر التحقق من الدخول. / Identifiants invalides ou session expirée.'
      : response.status === 409 ? 'تغير الملف. أعد تحميله قبل المحاولة. / Le dossier a changé. Actualisez-le.'
      : 'تعذر إكمال الطلب. / La demande a échoué.'
    throw new ApiError(response.status, validation || problem?.detail || problem?.title || fallback)
  }
  if (session && !stillCurrent) throw new ApiError(401, 'انتهت جلسة الدخول. / Session expirée.')
  if (stillCurrent && session) touch(options.principal!, session)
  return response
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const session = options.principal ? sessionStore.get(options.principal) : null
  const response = await send(path, options)
  const value = response.status === 204 ? undefined as T : await response.json() as T
  assertCurrent(options.principal, session)
  return value
}
export async function upload(path: string, file: File, principal: Principal): Promise<Attachment> {
  const session = sessionStore.get(principal)
  const response = await send(path, { method: 'POST', principal }, file)
  const value = await response.json() as Attachment
  assertCurrent(principal, session)
  return value
}
export async function download(path: string, principal: Principal, filename = 'document.pdf') {
  const session = sessionStore.get(principal)
  const response = await send(path, { principal })
  const bytes = await response.blob()
  assertCurrent(principal, session)
  const url = URL.createObjectURL(bytes)
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function assertCurrent(principal: Principal | undefined, expected: Session | null) {
  if (principal && (!expected || sessionStore.get(principal)?.token !== expected.token))
    throw new ApiError(401, 'انتهت جلسة الدخول. / Session expirée.')
}
