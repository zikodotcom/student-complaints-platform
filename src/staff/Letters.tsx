import { useState } from 'react'
import type { Correspondence, StaffComplaint } from '../api'
import { dateLabel, Field, t } from '../ui'
import { Save, staff, TextInput, useDesk } from './shared'

export type LetterRow = { letter: Correspondence; overdue: boolean }
export function Letters({ c, letters }: { c: StaffComplaint; letters: LetterRow[] }) {
  const { role, lang } = useDesk()
  const [destination, setDestination] = useState('Administration')
  const consent =
    destination === 'Administration'
      ? c.consentAdministration
      : destination === 'Parliament'
        ? c.consentParliament
        : c.consentMediator
  const path = 'complaints/' + c.id + '/correspondence'
  return (
    <section className="panel">
      <h2>{t(lang, 'سجل المراسلات', 'Courrier')}</h2>
      {letters.map(({ letter: l, overdue }) => (
        <details key={l.id}>
          <summary>
            {l.recipient} · {dateLabel(l.deadline, lang)} {overdue && t(lang, 'متأخر', 'En retard')}
          </summary>
          <p>
            {l.destination} · {l.body}
          </p>
          {l.reply ? (
            <p>
              {l.reply} · {dateLabel(l.repliedAt!, lang)}
            </p>
          ) : (
            <Save
              name="reply"
              label={t(lang, 'حفظ الرد', 'Enregistrer la réponse')}
              action={(d) => staff(path + '/' + l.id + '/reply', { reply: d.get('reply') }, 'PUT')}
            >
              <TextInput name="reply" label={t(lang, 'الرد الوارد', 'Réponse reçue')} multiline max={10000} />
            </Save>
          )}
        </details>
      ))}
      {c.categoryApproved && (
        <details>
          <summary>{t(lang, 'تسجيل مراسلة', 'Consigner un courrier')}</summary>
          <p>
            {t(
              lang,
              'هذا تسجيل فقط. راجع النص والموافقة قبل الإرسال الخارجي.',
              'Enregistrement seul. Vérifiez le texte et le consentement avant tout envoi externe.',
            )}
          </p>
          <Save
            name="correspondence"
            onSaved={() => setDestination('Administration')}
            label={t(lang, 'تسجيل', 'Enregistrer')}
            action={(d) =>
              staff(path, {
                destination,
                recipient: d.get('recipient'),
                body: d.get('body'),
                deadline: new Date(String(d.get('deadline'))).toISOString(),
                shareIdentity: consent && d.has('shareIdentity'),
                shareDocuments: consent && d.has('shareDocuments'),
              })
            }
          >
            <Field label={t(lang, 'الجهة', 'Destination')}>
              <select name="destination" value={destination} onChange={(e) => setDestination(e.target.value)}>
                <option value="Administration">{t(lang, 'الإدارة', 'Administration')}</option>
                {role === 'Central' && (
                  <>
                    <option value="Parliament">{t(lang, 'البرلمان', 'Parlement')}</option>
                    <option value="Mediator">{t(lang, 'الوسيط', 'Médiateur')}</option>
                  </>
                )}
              </select>
            </Field>
            <div key={destination}>
              <b>
                {consent
                  ? t(lang, 'المشاركة مأذونة', 'Partage autorisé')
                  : t(lang, 'لا موافقة على المشاركة', 'Partage non autorisé')}
              </b>
              <label className="choice">
                <input name="shareIdentity" disabled={!consent} type="checkbox" />
                {t(lang, 'مشاركة الهوية', 'Partager l’identité')}
              </label>
              <label className="choice">
                <input name="shareDocuments" disabled={!consent} type="checkbox" />
                {t(lang, 'مشاركة الوثائق', 'Partager les documents')}
              </label>
            </div>
            <TextInput name="recipient" label={t(lang, 'المرسل إليه', 'Destinataire')} />
            <TextInput name="body" label={t(lang, 'النص', 'Texte')} multiline max={9000} />
            <Field label={t(lang, 'أجل المتابعة بالتوقيت المحلي', 'Échéance locale')}>
              <input type="datetime-local" name="deadline" required />
            </Field>
          </Save>
        </details>
      )}
    </section>
  )
}
