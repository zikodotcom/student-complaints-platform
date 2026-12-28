import { useState, type KeyboardEvent } from 'react'
import { download, type Attachment, type CaseDetail } from '../api'
import { categoryLabel, dateLabel, Field, statusLabel, t } from '../ui'
import { Letters, type LetterRow } from './Letters'
import { Save, staff, useDesk } from './shared'
import { Workflow } from './Workflow'
import { DashboardIcon } from './DashboardLayout'

export type AuditEntry = { id: string; actorId: string | null; action: string; createdAt: string }
export type FileView = { audit?: AuditEntry[]; detail: CaseDetail; attachments: Attachment[]; letters: LetterRow[] }
type Tab = 'summary' | 'followup' | 'messages' | 'letters' | 'history'
const tabs: Tab[] = ['summary', 'followup', 'messages', 'letters', 'history']

export default function Details({ detail, attachments, letters, audit }: FileView) {
  const { lang, members, institutions, run } = useDesk()
  const c = detail.complaint
  const text = (ar: string, fr: string) => t(lang, ar, fr)
  const [tab, setTab] = useState<Tab>('summary')
  const [messageKind, setMessageKind] = useState<'public' | 'internal'>('public')
  const [body, setBody] = useState('')
  const username = (id: string | null) => members.find(user => user.id === id)?.username ?? '—'
  const institution = institutions.find(value => value.id === c.institutionId)
  const labels: Record<Tab, string> = { summary: text('الملف', 'Dossier'), followup: text('المتابعة', 'Suivi'), messages: text('الرسائل', 'Messages'), letters: text('المراسلات', 'Courrier'), history: text('السجل', 'Historique') }
  const messages = detail.messages.filter(message => message.isInternal === (messageKind === 'internal'))
  function keyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number
    if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') next = (index + (event.key === 'ArrowRight' ? 1 : -1) * (lang === 'ar' ? -1 : 1) + tabs.length) % tabs.length
    else return
    event.preventDefault(); setTab(tabs[next]); document.getElementById('case-tab-' + tabs[next])?.focus()
  }
  const consents = [
    [text('الإدارة', 'Administration'), c.consentAdministration],
    [text('البرلمان', 'Parlement'), c.consentParliament],
    [text('الوسيط', 'Médiateur'), c.consentMediator],
    ...(c.sensitive ? [[text('الفرع', 'Antenne'), c.consentBranch]] : []),
  ] as [string, boolean][]
  return <div className="case-detail">
    <header className="panel case-summary-header"><div className="case-header-identity"><span className="case-file-icon"><DashboardIcon name="cases"/></span><div><bdi className="mono">{c.trackingNumber}</bdi><p>{institution?.name} · {categoryLabel(c.category, lang)}</p></div></div><div className="case-header-badges"><span className={'case-status case-status-' + c.status.toLowerCase()}>{statusLabel(c.status, lang)}</span>{c.sensitive && <span className="case-sensitive"><DashboardIcon name="shield"/>{text('وصول مقيّد', 'Accès restreint')}</span>}</div></header>
    <div className="case-detail-tabs" role="tablist" aria-label={text('أقسام ملف الشكاية', 'Rubriques du dossier')}>
      {tabs.map((item, index) => <button key={item} type="button" role="tab" id={'case-tab-' + item} aria-selected={tab === item} aria-controls={'case-panel-' + item} tabIndex={tab === item ? 0 : -1} onKeyDown={event => keyboard(event, index)} onClick={() => setTab(item)}>{labels[item]}{item === 'messages' && <b>{detail.messages.length}</b>}{item === 'letters' && <b>{letters.length}</b>}</button>)}
    </div>
    <div role="tabpanel" id={'case-panel-' + tab} aria-labelledby={'case-tab-' + tab} className="case-detail-panel">
      {tab === 'summary' && <div className="case-summary-grid"><div className="case-summary-main">
        <section className="panel case-description"><h2>{text('وصف الشكاية', 'Description de la plainte')}</h2><p>{c.description}</p><div className="case-created">{text('تاريخ الإيداع', 'Déposé le')} · {dateLabel(c.createdAt, lang)}</div></section>
        <section className="panel case-legal-answer"><div className="staff-section-heading"><h2>{text('الجواب القانوني', 'Réponse juridique')}</h2><button type="button" className="admin-text-action" onClick={() => setTab('followup')}>{text('المتابعة', 'Suivi')} {lang === 'ar' ? '←' : '→'}</button></div>{c.legalAnswer ? <p>{c.legalAnswer}</p> : <p className="muted">{text('لم يُسجّل جواب قانوني بعد. افتح تبويب المتابعة لمراجعة الملف.', 'Aucune réponse juridique enregistrée. Ouvrez le suivi pour examiner le dossier.')}</p>}</section>
        <section className="panel"><div className="staff-section-heading"><h2>{text('المرفقات', 'Pièces jointes')}</h2><span className="staff-subtle-label">{attachments.length}</span></div>{attachments.length ? <ul className="case-attachments">{attachments.map((attachment, index) => <li key={attachment.id}><span className="case-file-icon"><DashboardIcon name="cases"/></span><div><b>{attachment.originalName || 'PDF ' + (index + 1)}</b><small>{Math.ceil(attachment.length / 1024)} KB</small></div><button type="button" className="button secondary" onClick={() => run(() => download('/api/staff/complaints/' + c.id + '/attachments/' + attachment.id, 'staff', attachment.originalName || 'document.pdf'), false)}>{text('تحميل', 'Télécharger')}</button></li>)}</ul> : <p className="muted">{text('لا توجد مرفقات لهذا الملف.', 'Aucune pièce jointe à ce dossier.')}</p>}</section>
      </div><aside className="case-summary-side">
        <section className="panel"><h2>{text('المسؤولون عن الملف', 'Équipe responsable')}</h2><dl className="case-facts"><div><dt>{text('المسؤول', 'Responsable')}</dt><dd><bdi>{username(c.ownerId)}</bdi></dd></div><div><dt>{text('النائب', 'Suppléant')}</dt><dd><bdi>{username(c.deputyId)}</bdi></dd></div><div><dt>{text('آخر تحديث', 'Dernière activité')}</dt><dd>{dateLabel(c.updatedAt, lang)}</dd></div></dl>{c.sensitive && <details className="case-access-details"><summary>{text('من يمكنه الاطلاع؟', 'Qui peut consulter ?')}</summary>{c.sensitiveAccessIds.map(id => <p key={id}><bdi>{username(id)}</bdi></p>)}</details>}</section>
        <section className="panel"><h2>{text('التواصل مع الطالب', 'Contact étudiant')}</h2>{c.name || c.phone ? <dl className="case-facts">{c.name && <div><dt>{text('الاسم', 'Nom')}</dt><dd>{c.name}</dd></div>}{c.phone && <div><dt>{text('الهاتف', 'Téléphone')}</dt><dd><bdi>{c.phone}</bdi></dd></div>}</dl> : <p className="case-side-help">{text('لم يترك الطالب بيانات تواصل. استخدم الرسائل داخل المنصة.', 'Aucune coordonnée renseignée. Utilisez les messages de la plateforme.')}</p>}<button type="button" className="button secondary case-contact-action" onClick={() => { setMessageKind('public'); setTab('messages') }}><DashboardIcon name="correspondence"/>{text('إرسال رسالة', 'Envoyer un message')}</button></section>
        <section className="panel"><h2>{text('موافقات المشاركة', 'Autorisations de partage')}</h2><ul className="case-consents">{consents.map(([label, allowed]) => <li key={label}><span>{label}</span><b className={allowed ? 'is-allowed' : ''}>{allowed ? text('موافق', 'Autorisé') : text('غير موافق', 'Non autorisé')}</b></li>)}</ul></section>
      </aside></div>}
      {tab === 'followup' && <div className="case-followup"><div className="case-tab-intro"><h2>{text('متابعة الملف', 'Suivi du dossier')}</h2><p>{text('راجع التصنيف، حدّث الحالة أو عيّن المسؤولين عن المتابعة.', 'Vérifiez la qualification, actualisez le statut ou désignez l’équipe responsable.')}</p></div><Workflow c={c}/></div>}
      {tab === 'messages' && <section className="panel case-message-panel"><div className="case-message-switch" role="group" aria-label={text('نوع الرسائل', 'Type de messages')}><button type="button" data-testid="message-mode-public" aria-pressed={messageKind === 'public'} onClick={() => setMessageKind('public')}>{text('رسائل الطالب', 'Messages avec l’étudiant')}</button><button type="button" data-testid="message-mode-internal" aria-pressed={messageKind === 'internal'} onClick={() => setMessageKind('internal')}>{text('ملاحظات الفريق', 'Notes internes')}</button></div>
        <p className="case-message-privacy">{messageKind === 'internal' ? text('هذه الملاحظات خاصة بالفريق ولا يراها الطالب.', 'Ces notes sont réservées à l’équipe et invisibles pour l’étudiant.') : text('تظهر هذه الرسائل للطالب في صفحة تتبع شكايته.', 'Ces messages apparaissent dans le suivi du dossier de l’étudiant.')}</p>
        <div className="case-message-thread">{messages.map(message => <article key={message.id} className={'case-message'+(!message.authorId ? ' from-student' : '')}><header><b>{message.authorId ? username(message.authorId) : text('الطالب', 'Étudiant')}</b><time dateTime={message.createdAt}>{dateLabel(message.createdAt, lang)}</time></header><p>{message.body}</p></article>)}{!messages.length && <p className="case-message-empty">{messageKind === 'internal' ? text('لا توجد ملاحظات داخلية بعد.', 'Aucune note interne pour le moment.') : text('لا توجد رسائل بعد.', 'Aucun message pour le moment.')}</p>}</div>
        <Save name="messages" onSaved={() => setBody('')} label={messageKind === 'internal' ? text('حفظ الملاحظة', 'Enregistrer la note') : text('إرسال للطالب', 'Envoyer à l’étudiant')} action={data => staff('complaints/' + c.id + '/messages', { body: data.get('body'), isInternal: messageKind === 'internal' })}><Field label={messageKind === 'internal' ? text('ملاحظة داخلية', 'Note interne') : text('رسالتك للطالب', 'Votre message à l’étudiant')}><textarea required name="body" maxLength={4000} rows={4} value={body} onChange={event => setBody(event.target.value)}/></Field></Save>
      </section>}
      {tab === 'letters' && <Letters c={c} letters={letters}/>}
      {tab === 'history' && <div className="case-history"><section className="panel"><h2>{text('مسار الشكاية', 'Parcours du dossier')}</h2><ol className="timeline">{detail.history.slice().reverse().map(event => <li key={event.id}><span className="timeline-marker">•</span><div><b>{statusLabel(event.to, lang)}</b><time>{dateLabel(event.createdAt, lang)}</time>{event.message && <p>{event.message}</p>}<small>{event.actorId ? username(event.actorId) : text('الطالب أو المنصة', 'Étudiant ou plateforme')}</small></div></li>)}</ol></section>{audit && <details className="panel case-audit"><summary>{text('سجل الولوج والتغييرات · آخر 500 عملية', 'Journal des accès et changements · 500 dernières opérations')}</summary>{audit.map(entry => <p key={entry.id}><bdi>{entry.action}</bdi> · {dateLabel(entry.createdAt, lang)} · <bdi>{entry.actorId ? username(entry.actorId) : '—'}</bdi></p>)}</details>}</div>}
    </div>
    {tabs.filter(item => item !== tab).map(item => <div key={item} role="tabpanel" id={'case-panel-' + item} aria-labelledby={'case-tab-' + item} hidden/>)}
  </div>
}
