import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  request,
  upload,
  download,
  sessionStore,
  useSession,
  type Session,
  type Receipt,
  type Category,
  type StudentComplaint,
  type Attachment,
  type Institution,
} from './api'
import {
  Field,
  PageHead,
  Notice,
  t,
  categoryLabel,
  categoryOptions,
  statusLabel,
  dateLabel,
  type Lang,
} from './ui'

type Props = { view: 'file' | 'track'; lang: Lang; initialCategory?: Category; onTrack: () => void }
type Consent = StudentComplaint['consents']
const none: Consent = { branch: false, administration: false, parliament: false, mediator: false }
const base = '/api/student/'
const attachments = base + 'attachments'
const student = { principal: 'student' } as const
const codeProps = {
  type: 'password',
  dir: 'ltr',
  required: true,
  pattern: '[0-9]{6}',
  inputMode: 'numeric',
  maxLength: 6,
  autoComplete: 'off',
} as const

function options(lang: Lang, value: Consent, set: (c: Consent) => void, sensitive: boolean) {
  const labels = {
    branch: t(
      lang,
      'السماح للفرع بالاطلاع على الملف الحساس عند الإحالة',
      'Autoriser la section locale à consulter le dossier sensible en cas de transfert',
    ),
    administration: t(lang, 'الإدارة', 'Administration'),
    parliament: t(lang, 'البرلمان', 'Parlement'),
    mediator: t(lang, 'مؤسسة الوسيط', 'Médiateur'),
  }
  function checkbox(key: keyof Consent) {
    return (
      <label className="choice">
        <input type="checkbox" checked={value[key]} onChange={(e) => set({ ...value, [key]: e.target.checked })} />
        {labels[key]}
      </label>
    )
  }
  return (
    <>
      {sensitive && checkbox('branch')}
      <p>
        {t(
          lang,
          'أوافق على مشاركة هويتي ووثائقي مع الجهات المختارة (اختياري)',
          'J’autorise le partage de mon identité et de mes documents avec les destinataires cochés (facultatif)',
        )}
      </p>
      {checkbox('administration')}
      {checkbox('parliament')}
      {checkbox('mediator')}
    </>
  )
}

type Pending = { file: File; error?: string }
function invalid(files: Pending[], count: number, lang: Lang) {
  if (files.length + count > 10) return t(lang, 'الحد الأقصى 10 ملفات', '10 fichiers maximum')
  const bad = files.filter(
    ({ file }) =>
      !file.size ||
      file.size > 5242880 ||
      !/\.pdf$/i.test(file.name) ||
      (file.type && file.type !== 'application/pdf'),
  )
  if (bad.length)
    return (
      t(lang, 'ملف غير صالح أو كبير', 'PDF invalide ou trop volumineux') +
      ' — ' +
      bad.map((p) => p.file.name).join(', ')
    )
}

function picker(lang: Lang, files: Pending[], set: (next: Pending[]) => void, count = 0) {
  const error = invalid(files, count, lang)
  return (
    <>
      <Field
        label={t(
          lang,
          'مرفقات PDF، 5 ميبيبايت لكل ملف، 10 ملفات إجمالا',
          'Pièces PDF, 5 Mio par fichier, 10 au total',
        )}
      >
        <input
          type="file"
          accept=".pdf,application/pdf"
          multiple
          onChange={(e) => {
            set([...files, ...Array.from(e.target.files ?? [], (file) => ({ file }))])
            e.target.value = ''
          }}
        />
      </Field>
      {files.map(({ file, error }, i) => (
        <div key={i}>
          <bdi>{file.name}</bdi>{' '}
          <button type="button" className="button secondary" onClick={() => set(files.filter((_, j) => j !== i))}>
            {t(lang, 'إزالة', 'Retirer')}
          </button>
          {error && <Notice error>{error}</Notice>}
        </div>
      ))}
      {error && <Notice error>{error}</Notice>}
    </>
  )
}

async function send(files: Pending[], session: Session, signal: AbortSignal) {
  const failures: Pending[] = []
  for (const { file } of files) {
    signal.throwIfAborted()
    try {
      if (sessionStore.get('student')?.token !== session.token) throw new Error('انتهت الجلسة / Session expirée')
      await upload(attachments, file, 'student')
    } catch (reason) {
      failures.push({ file, error: (reason as Error).message })
    }
  }
  return failures
}

async function login(trackingNumber: string, secretCode: string, signal: AbortSignal) {
  const session = await request<Session>(base + 'sessions', {
    method: 'POST',
    signal,
    body: { trackingNumber, secretCode },
  })
  signal.throwIfAborted()
  sessionStore.set('student', session)
  return session
}

export default function StudentPortal(props: Props) {
  const session = useSession('student')
  if (props.view === 'file') return <Filing {...props} />
  return session ? <Case key={session.token} lang={props.lang} session={session} /> : <Login lang={props.lang} />
}

function useLifetime() {
  const [lifetime] = useState(() => ({ controller: new AbortController() }))
  useEffect(() => {
    const controller = new AbortController()
    lifetime.controller = controller
    return () => controller.abort()
  }, [lifetime])
  return lifetime
}

function Filing({ lang, initialCategory, onTrack }: Props) {
  const lifetime = useLifetime()
  const pending = useRef(false)
  const tr = (ar: string, fr: string) => t(lang, ar, fr)
  const [step, move] = useState(0)
  const [institutions, list] = useState<Institution[]>()
  const [attempt, retry] = useState(0)
  const [category, choose] = useState(initialCategory)
  const [university, setUniversity] = useState('')
  const [institutionId, setInstitution] = useState('')
  const [sensitive, mark] = useState(false)
  const [values, change] = useState(none)
  const [title, setTitle] = useState('')
  const [description, describe] = useState('')
  const [files, setFiles] = useState<Pending[]>([])
  const [complete, uploaded] = useState(false)
  const [receipt, save] = useState<Receipt>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const session = useSession('student')
  useEffect(() => {
    const controller = new AbortController()
    request<Institution[]>('/api/institutions', { signal: controller.signal })
      .then(list)
      .catch((reason) => {
        if (!controller.signal.aborted) fail(reason.message)
      })
    return () => controller.abort()
  }, [attempt])
  const steps = [
    tr('التصنيف والمؤسسة', 'Catégorie et établissement'),
    tr('التفاصيل', 'Détails'),
    tr('الموافقات والرمز', 'Autorisations et code'),
  ]
  const warning = tr(
    'احتفظ برقم التتبع والرمز السري. لا يمكن استرجاعهما حتى برسالة نصية ولو أدخلت رقم الهاتف.',
    'Conservez le numéro de suivi et le code secret. Aucune récupération possible, même par SMS avec un téléphone renseigné.',
  )
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || pending.current) return
    fail('')
    if (!receipt && step < 2) {
      if (!category) return fail(tr('اختر التصنيف', 'Choisissez une catégorie'))
      if (step === 1 && (!title.trim() || description.trim().length < 15 || invalid(files, 0, lang)))
        return fail(
          tr(
            'تحقق من العنوان والوصف (15 حرفا على الأقل) والمرفقات',
            'Vérifiez le titre, la description (15 caractères minimum) et les fichiers',
          ),
        )
      move(step + 1)
      window.scrollTo(0, 0)
      return
    }
    const data = new FormData(event.currentTarget)
    const secretCode = String(data.get('code') ?? '')
    let result = receipt
    pending.current = true
    const signal = lifetime.controller.signal
    wait(true)
    try {
      if (!result) {
        const confirmSecretCode = String(data.get('confirm'))
        if (
          secretCode !== confirmSecretCode ||
          new Set(secretCode).size <= 2 ||
          secretCode.slice(0, 3) === secretCode.slice(3) ||
          '01234567890123456789'.includes(secretCode) ||
          '98765432109876543210'.includes(secretCode)
        )
          return fail(
            tr(
              'أدخل رمزين متطابقين من ستة أرقام دون تكرار أو تسلسل بسيط.',
              'Saisissez deux codes identiques à six chiffres sans répétition ou suite simple.',
            ),
          )
        result = await request<Receipt>(base + 'complaints', {
          signal,
          method: 'POST',
          body: {
            category,
            institutionId,
            title: title.trim(),
            description: description.trim(),
            sensitive,
            name: String(data.get('name')).trim() || null,
            phone: String(data.get('phone')).trim() || null,
            secretCode,
            confirmSecretCode,
            consentBranch: sensitive && values.branch,
            consentAdministration: values.administration,
            consentParliament: values.parliament,
            consentMediator: values.mediator,
          },
        })
        if (lifetime.controller.signal.aborted) return
        save(result)
        if (session && sessionStore.get('student') === session) {
          void request('/api/sessions/logout', { ...student, method: 'POST' }).catch(() => {})
          sessionStore.clear('student')
        }
        setTitle('')
        describe('')
        window.scrollTo(0, 0)
      }
      if (files.length) {
        const auth =
          receipt && session ? session : await login(result.trackingNumber, secretCode, lifetime.controller.signal)
        const remaining = await send(files, auth, signal)
        if (signal.aborted || (sessionStore.get('student') && sessionStore.get('student') !== auth)) return
        setFiles(remaining)
        if (!remaining.length) uploaded(true)
      }
    } catch (reason) {
      if (!signal.aborted) fail((reason as Error).message)
    } finally {
      pending.current = false
      if (!signal.aborted) wait(false)
    }
  }
  const codeLabel = tr('الرمز السري (6 أرقام)', 'Code secret (6 chiffres)')
  if (receipt)
    return (
      <section className="panel receipt">
        <h1>{tr('تم تسجيل الشكاية', 'Plainte enregistrée')}</h1>
        <p>{tr('رقم التتبع', 'Numéro de suivi')}</p>
        <h2 className="mono receipt-number" data-testid="tracking" dir="ltr">
          {receipt.trackingNumber}
        </h2>
        <Notice>{lang === 'ar' ? receipt.warning || warning : warning}</Notice>
        {busy ? (
          <p role="status">{tr('جار رفع المرفقات…', 'Envoi des fichiers…')}</p>
        ) : (
          <>
            {error && <Notice error>{error}</Notice>}
            {complete && <Notice>{tr('تم رفع جميع المرفقات', 'Toutes les pièces ont été envoyées')}</Notice>}
            {!!files.length && (
              <form onSubmit={submit}>
                <p>
                  {tr(
                    'لم تُرفع الملفات التالية. يمكنك إعادة رفعها دون إعادة تقديم الشكاية.',
                    'Ces fichiers restent à envoyer. Réessayez sans redéposer la plainte.',
                  )}
                </p>
                {picker(lang, files, setFiles)}
                {!session && (
                  <Field label={codeLabel}>
                    <input {...codeProps} name="code" />
                  </Field>
                )}
                <button className="button secondary" disabled={!!invalid(files, 0, lang)}>
                  {tr('إعادة الرفع', 'Réessayer l’envoi')}
                </button>
              </form>
            )}
            <button className="button primary" onClick={onTrack}>
              {tr('تتبع الشكاية', 'Suivre ma plainte')}
            </button>
          </>
        )}
      </section>
    )
  return (
    <>
      <PageHead title={t(lang, 'تقديم شكاية', 'Déposer une plainte')} />
      <div className="layout">
        <form className="panel" onSubmit={submit}>
          <ol className="stepper">
            {steps.map((label, i) => (
              <li key={i} className={step === i ? 'active' : ''} aria-current={step === i ? 'step' : undefined}>
                <span>{i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
          <fieldset disabled={busy} style={{ border: 0, padding: 0, minWidth: 0, margin: 0 }}>
            {step === 0 && (
              <>
                <div className="picker">
                  {categoryOptions.map((c) => (
                    <button
                      type="button"
                      key={c}
                      data-testid={c}
                      className={category === c ? 'selected' : ''}
                      aria-pressed={category === c}
                      onClick={() => {
                        choose(c)
                        mark(false)
                        change({ ...values, branch: false })
                      }}
                    >
                      {categoryLabel(c, lang)}
                    </button>
                  ))}
                </div>
                {category === 'Rights' && (
                  <label className="choice">
                    <input
                      type="checkbox"
                      checked={sensitive}
                      onChange={(e) => {
                        mark(e.target.checked)
                        change({ ...values, branch: false })
                      }}
                    />
                    {tr('حالة حساسة تستوجب تقييد الاطلاع', 'Dossier sensible à accès restreint')}
                  </label>
                )}
                {!institutions && !error && <p role="status">{tr('جار التحميل…', 'Chargement…')}</p>}
                {institutions?.length === 0 && (
                  <Notice>{tr('لا توجد مؤسسات متاحة.', 'Aucun établissement disponible.')}</Notice>
                )}
                {((!institutions && error) || institutions?.length === 0) && (
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => {
                      fail('')
                      list(undefined)
                      retry(attempt + 1)
                    }}
                  >
                    {tr('إعادة المحاولة', 'Réessayer')}
                  </button>
                )}
                <div className="field-grid">
                  <Field label={tr('الجامعة', 'Université')}>
                    <select
                      required
                      value={university}
                      onChange={(e) => {
                        setUniversity(e.target.value)
                        setInstitution('')
                      }}
                    >
                      <option value="">—</option>
                      {Array.from(new Set(institutions?.map((i) => i.university)), (u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={tr('المؤسسة', 'Établissement')}>
                    <select
                      required
                      disabled={!university}
                      value={institutionId}
                      onChange={(e) => setInstitution(e.target.value)}
                    >
                      <option value="">—</option>
                      {institutions
                        ?.filter((i) => i.university === university)
                        .map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                </div>
              </>
            )}
            {step === 1 && (
              <>
                <Field label={tr('عنوان الشكاية', 'Titre de la plainte')}>
                  <input
                    required
                    name="title"
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </Field>
                <Field label={tr('الوصف (15 حرفا على الأقل)', 'Description (15 caractères minimum)')}>
                  <textarea
                    required
                    name="description"
                    rows={7}
                    minLength={15}
                    maxLength={10000}
                    value={description}
                    onChange={(e) => describe(e.target.value)}
                  />
                </Field>
                {picker(lang, files, setFiles)}
              </>
            )}
            <div hidden={step !== 2}>
              <div className="field-grid">
                <Field label={tr('الاسم (اختياري)', 'Nom (facultatif)')}>
                  <input name="name" maxLength={120} />
                </Field>
                <Field label={tr('الهاتف (اختياري)', 'Téléphone (facultatif)')}>
                  <input type="tel" name="phone" dir="ltr" pattern="[+]?[0-9 ]{8,20}" disabled={step !== 2} />
                </Field>
              </div>
              {options(lang, values, change, sensitive)}
              <div className="field-grid">
                <Field label={codeLabel}>
                  <input {...codeProps} name="code" disabled={step !== 2} />
                </Field>
                <Field label={tr('تأكيد الرمز', 'Confirmer le code')}>
                  <input {...codeProps} name="confirm" disabled={step !== 2} />
                </Field>
              </div>
              <Notice>{warning}</Notice>
            </div>
            {error && <Notice error>{error}</Notice>}
            <div className="form-actions">
              {step > 0 && (
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => {
                    move(step - 1)
                    fail('')
                  }}
                >
                  {tr('السابق', 'Retour')}
                </button>
              )}
              <button type="submit" className="button primary">
                {busy ? '…' : step === 2 ? tr('إرسال الشكاية', 'Envoyer la plainte') : tr('التالي', 'Suivant')}
              </button>
            </div>
          </fieldset>
        </form>
        <aside className="panel side-note">
          <h2>{tr('خصوصيتك', 'Confidentialité')}</h2>
          <p>
            {tr(
              'الاسم والهاتف اختياريان. تجنب ذكر بيانات شخصية غير ضرورية في الوصف والوثائق.',
              'Nom et téléphone facultatifs. Évitez les données personnelles inutiles dans le récit et les documents.',
            )}
          </p>
          <p>{warning}</p>
        </aside>
      </div>
    </>
  )
}

function Login({ lang }: { lang: Lang }) {
  const lifetime = useLifetime()
  const pending = useRef(false)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || pending.current) return
    const data = new FormData(event.currentTarget)
    pending.current = true
    const signal = lifetime.controller.signal
    wait(true)
    try {
      await login(
        String(data.get('trackingNumber')).trim().toUpperCase(),
        String(data.get('code')),
        lifetime.controller.signal,
      )
    } catch (reason) {
      if (!signal.aborted) fail((reason as Error).message)
    } finally {
      pending.current = false
      if (!signal.aborted) wait(false)
    }
  }
  return (
    <>
      <PageHead title={t(lang, 'تتبع الشكاية', 'Suivre ma plainte')} />
      <form className="panel" style={{ maxWidth: 600, margin: 'auto' }} onSubmit={submit}>
        <Field label={t(lang, 'رقم التتبع', 'Numéro de suivi')}>
          <input
            dir="ltr"
            name="trackingNumber"
            required
            pattern="[A-Za-z0-9]{4}-[A-Za-z0-9]{4}"
            placeholder="XXXX-XXXX"
            autoComplete="off"
          />
        </Field>
        <Field label={t(lang, 'الرمز السري (6 أرقام)', 'Code secret (6 chiffres)')}>
          <input name="code" {...codeProps} />
        </Field>
        <Notice>
          {t(
            lang,
            'بعد خمس محاولات خاطئة يتوقف الدخول لمدة 15 دقيقة.',
            'Après cinq échecs, l’accès est bloqué pendant 15 minutes.',
          )}
        </Notice>
        {error && <Notice error>{error}</Notice>}
        <button disabled={busy} className="button primary">
          {busy ? '…' : t(lang, 'دخول', 'Connexion')}
        </button>
      </form>
    </>
  )
}

function Case({ lang, session }: { lang: Lang; session: Session }) {
  const tr = (ar: string, fr: string) => t(lang, ar, fr)
  const [item, show] = useState<StudentComplaint>()
  const [values, change] = useState(none)
  const [docs, list] = useState<Attachment[]>([])
  const [docsReady, ready] = useState(false)
  const [files, setFiles] = useState<Pending[]>([])
  const [busy, wait] = useState(true)
  const [error, fail] = useState('')
  const [notice, report] = useState('')
  const [body, write] = useState('')
  const lifetime = useLifetime()
  const pending = useRef(false)
  function current(signal: AbortSignal) {
    return !signal.aborted && sessionStore.get('student') === session
  }
  async function loadFiles(signal: AbortSignal) {
    if (!current(signal)) return
    ready(false)
    const attachmentsList = await request<Attachment[]>(attachments, { ...student, signal })
    if (!current(signal)) return
    list(attachmentsList)
    ready(true)
  }
  async function load(signal = lifetime.controller.signal) {
    if (!current(signal)) return
    const data = await request<StudentComplaint>(base + 'complaint', { ...student, signal })
    if (!current(signal)) return
    show(data)
    change(data.consents)
    await loadFiles(signal)
  }
  async function run(action: () => Promise<void>, success = '') {
    const signal = lifetime.controller.signal
    if (busy || pending.current || !current(signal)) return
    pending.current = true
    wait(true)
    fail('')
    report('')
    try {
      await action()
      if (current(signal) && success) report(success)
    } catch (reason) {
      if (current(signal)) fail((reason as Error).message)
    } finally {
      pending.current = false
      if (current(signal)) wait(false)
    }
  }
  useEffect(() => {
    const signal = lifetime.controller.signal
    load(signal)
      .catch((reason) => {
        if (current(signal)) fail(reason.message)
      })
      .finally(() => {
        if (current(signal)) wait(false)
      })
  }, [session, lifetime])
  function logout() {
    void request('/api/sessions/logout', { ...student, method: 'POST' }).catch(() => {})
    sessionStore.clear('student')
  }
  function reply(event: FormEvent) {
    event.preventDefault()
    void run(
      async () => {
        const signal = lifetime.controller.signal
        await request(base + 'messages', { ...student, signal, method: 'POST', body: { body: body.trim() } })
        if (!current(signal)) return
        write('')
        await load()
      },
      tr('تم إرسال الرد', 'Réponse envoyée'),
    )
  }
  return (
    <>
      <PageHead title={tr('تتبع الشكاية', 'Suivre ma plainte')} />
      <div className="spread">
        <button className="button secondary" disabled={busy} onClick={() => run(() => load())}>
          {tr('تحديث', 'Actualiser')}
        </button>
        <button className="button secondary" onClick={logout}>
          {tr('تسجيل الخروج', 'Déconnexion')}
        </button>
      </div>
      {busy && <p role="status">{tr('جار التحميل…', 'Chargement…')}</p>}
      {error && <Notice error>{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}
      {item && (
        <fieldset
          disabled={busy}
          className="layout"
          style={{ border: 0, padding: 0, marginInline: 0, minWidth: 0, overflowWrap: 'anywhere' }}
        >
          <div style={{ minWidth: 0 }}>
            <article className="panel">
              <div className="spread">
                <bdi className="mono">{item.trackingNumber}</bdi>
                <span className="badge">{statusLabel(item.status, lang)}</span>
              </div>
              <h2>{item.title}</h2>
              <small>
                {categoryLabel(item.category, lang)} · {dateLabel(item.createdAt, lang)}
              </small>
              <p style={{ whiteSpace: 'pre-wrap' }}>{item.description}</p>
              {item.legalAnswer && (
                <Notice>
                  <strong>{tr('الجواب القانوني', 'Réponse juridique')}</strong>
                  <br />
                  <span style={{ whiteSpace: 'pre-wrap' }}>{item.legalAnswer}</span>
                </Notice>
              )}
            </article>
            <form className="panel" onSubmit={reply}>
              <h2>{tr('المراسلات', 'Messages')}</h2>
              {item.messages.map((message, i) => (
                <div key={i} className="callout">
                  <strong>{message.fromStudent ? tr('أنت', 'Vous') : tr('الفريق', 'Équipe')}</strong> ·{' '}
                  <time>{dateLabel(message.createdAt, lang)}</time>
                  <p style={{ whiteSpace: 'pre-wrap' }}>{message.body}</p>
                </div>
              ))}
              {item.status === 'Closed' && (
                <Notice>{tr('سيؤدي الرد إلى إعادة فتح الملف.', 'Votre réponse rouvrira le dossier.')}</Notice>
              )}
              <Field label={tr('ردك', 'Votre réponse')}>
                <textarea
                  name="body"
                  rows={4}
                  maxLength={4000}
                  required
                  value={body}
                  onChange={(e) => write(e.target.value)}
                />
              </Field>
              <button type="submit" className="button primary" disabled={!body.trim()}>
                {tr('إرسال الرد', 'Envoyer la réponse')}
              </button>
            </form>
            <section className="panel">
              <h2>{tr('المرفقات', 'Pièces jointes')}</h2>
              {docs.map((doc, i) => (
                <div key={doc.id}>
                  <button
                    className="button secondary"
                    onClick={() =>
                      run(() => download(attachments + '/' + doc.id, 'student', 'document-' + (i + 1) + '.pdf'))
                    }
                  >
                    {tr('تحميل', 'Télécharger')} PDF {i + 1} · {Math.ceil(doc.length / 1024)} KiB
                  </button>
                </div>
              ))}
              {picker(lang, files, setFiles, docs.length)}
              <button
                className="button primary"
                disabled={!docsReady || !files.length || !!invalid(files, docs.length, lang)}
                onClick={() =>
                  run(async () => {
                    const signal = lifetime.controller.signal
                    const remaining = await send(files, session, signal)
                    if (!current(signal)) return
                    setFiles(remaining)
                    if (!remaining.length) report(tr('تم رفع جميع المرفقات', 'Toutes les pièces ont été envoyées'))
                    await loadFiles(signal)
                  })
                }
              >
                {tr('رفع المرفقات', 'Envoyer les fichiers')}
              </button>
            </section>
          </div>
          <div style={{ minWidth: 0 }}>
            <section className="panel">
              <h2>{tr('مسار الشكاية', 'Historique')}</h2>
              <ol className="timeline">
                {[...item.history].reverse().map((event, i) => (
                  <li key={i}>
                    <span className="timeline-marker">•</span>
                    <div>
                      <strong>{statusLabel(event.to, lang)}</strong>
                      <br />
                      <time>{dateLabel(event.createdAt, lang)}</time>
                      <p>{event.message}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
            <section className="panel">
              <h2>{tr('الموافقات', 'Autorisations')}</h2>
              {options(lang, values, change, item.sensitive)}
              <button
                className="button secondary"
                onClick={() =>
                  run(
                    async () => {
                      await request(base + 'consents', {
                        ...student,
                        signal: lifetime.controller.signal,
                        method: 'PUT',
                        body: values,
                      })
                      await load()
                    },
                    tr('تم حفظ الموافقات', 'Autorisations enregistrées'),
                  )
                }
              >
                {tr('حفظ الموافقات', 'Enregistrer les autorisations')}
              </button>
            </section>
          </div>
        </fieldset>
      )}
    </>
  )
}
