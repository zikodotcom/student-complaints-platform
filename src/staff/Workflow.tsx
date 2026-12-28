import { useState } from 'react'
import type { StaffComplaint, Status, Role } from '../api'
import { categoryOptions, categoryLabel, statusLabel, Field, t } from '../ui'
import { Save, staff, useDesk } from './shared'

function assignment(data: FormData) {
  const ownerId = data.get('ownerId')
  const deputyId = data.get('deputyId')
  const officer = data.get('officer')
  const sensitiveReaderIds = data.has('sensitive') ? [ownerId, deputyId, officer].filter(Boolean) : []
  return { ownerId, deputyId, sensitiveReaderIds }
}

function Pair({ team, c }: { team: Role; c: StaffComplaint }) {
  const { members, lang, institutions } = useDesk()
  const branchId = institutions.find((i) => i.id === c.institutionId)?.branchId
  const teamUsers = members.filter((u) => u.role === team && (team !== 'Branch' || u.branchId === branchId))
  const [owner, setOwner] = useState('')
  const [deputy, setDeputy] = useState('')
  return (
    <>
      {teamUsers.length < 2 && (
        <p role="status">
          {t(
            lang,
            'التعيين يتطلب مسؤولاً ونائباً بحسابين نشطين مختلفين في الفريق. اطلب من إدارة المنصة تفعيل الحسابات ثم حدّث الملف.',
            'Il faut deux comptes actifs distincts dans cette équipe pour désigner un responsable et un suppléant. Contactez la plateforme puis actualisez le dossier.',
          )}
        </p>
      )}
      <div className="field-grid">
        <Field label={t(lang, 'المسؤول', 'Responsable')}>
          <select name="ownerId" required value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">—</option>
            {teamUsers.map((u) => (
              <option key={u.id} value={u.id} disabled={deputy === u.id}>
                {u.username}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t(lang, 'النائب', 'Suppléant')}>
          <select name="deputyId" required value={deputy} onChange={(e) => setDeputy(e.target.value)}>
            <option value="">—</option>
            {teamUsers.map((u) => (
              <option key={u.id} value={u.id} disabled={owner === u.id}>
                {u.username}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {c.sensitive && (
        <>
          <input type="hidden" name="sensitive" value="1" />
          <p>
            {t(
              lang,
              'القراءة محصورة في المسؤول ونائبه ومسؤول منصة ثالث عند الإحالة.',
              'Lecture réservée au binôme et, en cas de transfert, à un agent de plateforme.',
            )}
          </p>
          <Field label={t(lang, 'مسؤول المنصة', 'Agent de plateforme')}>
            <select name="officer" required={team !== 'Platform'}>
              <option value="">—</option>
              {members
                .filter((u) => u.role === 'Platform' && u.id !== owner && u.id !== deputy)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username}
                  </option>
                ))}
            </select>
          </Field>
        </>
      )}
    </>
  )
}

const targets: Record<Role, Status[]> = {
  Platform: ['Review', 'Info', 'Branch', 'Central', 'Call', 'Wait', 'Closed'],
  Branch: ['Review', 'Central', 'Info', 'Wait', 'Call'],
  Central: ['Review', 'Exec', 'Mps', 'Info', 'Wait', 'Call'],
}

export function Workflow({ c }: { c: StaffComplaint }) {
  const { lang, role, institutions } = useDesk()
  const institutionBranch = institutions.find((i) => i.id === c.institutionId)?.branchId
  const [status, setStatus] = useState<Status | ''>('')
  const path = 'complaints/' + c.id + '/'
  const team = c.branchId ? 'Branch' : c.isEscalated ? 'Central' : 'Platform'
  const choices = targets[role].filter((s) => {
    if (s === c.status) return false
    if (s === 'Call') return Boolean(c.phone)
    if (s === 'Branch')
      return Boolean(institutionBranch) && c.categoryApproved && (!c.sensitive || c.consentBranch)
    if (s === 'Central') return c.categoryApproved
    return true
  })
  return (
    <>
      {role === 'Platform' && (
        <details className="panel" open={!c.categoryApproved}>
          <summary>{t(lang, 'التصنيف والجواب القانوني', 'Qualification et réponse juridique')}</summary>
          <Save
            key={'qualification-' + c.version}
            name="qualification"
            label={t(lang, 'اعتماد الجواب للطالب', 'Valider la réponse à l’étudiant')}
            action={(d) =>
              staff(
                path + 'qualification',
                {
                  category: d.get('category'),
                  legalAnswer: d.get('legalAnswer'),
                  version: c.version,
                },
                'PUT',
              )
            }
          >
            <Field label={t(lang, 'التصنيف', 'Catégorie')}>
              <select name="category" defaultValue={c.category}>
                {categoryOptions
                  .filter((v) => !c.sensitive || v === 'Rights')
                  .map((v) => (
                    <option key={v} value={v}>
                      {categoryLabel(v, lang)}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label={t(lang, 'الجواب القانوني', 'Réponse juridique')}>
              <textarea
                name="legalAnswer"
                required
                maxLength={10000}
                rows={4}
                defaultValue={c.legalAnswer ?? ''}
              />
            </Field>
          </Save>
        </details>
      )}
      {c.status !== 'Closed' && (
        <section className="panel">
          <h2>{t(lang, 'تغيير الحالة', 'Changer de statut')}</h2>
          {role === 'Platform' && !institutionBranch && (
            <p>
              {t(
                lang,
                'لا ترتبط هذه المؤسسة بأي فرع، لذا لا يمكن إحالة الملف إلى فرع.',
                'Cet établissement n’est lié à aucune antenne. Le transfert local est indisponible.',
              )}
            </p>
          )}
          <Save
            key={'status-' + c.version}
            name="status"
            onSaved={() => setStatus('')}
            label={t(lang, 'تحديث الحالة', 'Mettre à jour')}
            action={(d) =>
              staff(path + 'status', {
                status,
                message: d.get('message'),
                version: c.version,
                ...assignment(d),
              })
            }
          >
            <Field label={t(lang, 'الحالة الجديدة', 'Nouveau statut')}>
              <select
                name="status"
                required
                value={status}
                onChange={(e) => setStatus(e.target.value as Status)}
              >
                <option value="">—</option>
                {choices.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s, lang)}
                  </option>
                ))}
              </select>
            </Field>
            {(status === 'Branch' || status === 'Central') && <Pair team={status} c={c} key={status} />}
            <Field label={t(lang, 'رسالة ظاهرة للطالب', 'Message visible par l’étudiant')}>
              <textarea name="message" required={status === 'Info' || status === 'Closed'} maxLength={4000} />
            </Field>
          </Save>
        </section>
      )}
      {role === 'Platform' && (
        <details className="panel">
          <summary>
            {t(lang, 'تغيير المسؤول والنائب', 'Réaffecter le dossier')} · {team}
          </summary>
          <Save
            key={'assignment-' + c.version}
            name="assignment"
            label={t(lang, 'حفظ التعيين', 'Enregistrer l’affectation')}
            action={(d) => staff(path + 'assignment', { version: c.version, ...assignment(d) }, 'PUT')}
          >
            <Pair team={team} c={c} />
          </Save>
        </details>
      )}
    </>
  )
}
