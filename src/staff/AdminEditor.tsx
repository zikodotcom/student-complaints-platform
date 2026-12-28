import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { GuideArticle, Role } from '../api'
import { Field, Notice, t, type Lang } from '../ui'
import { staff, useDesk } from './shared'

export type Editor = { kind: 'user' | 'branch' | 'institution' | 'article'; id: string; article?: GuideArticle }
export function staffRoleLabel(role: Role, lang: Lang) {
  return role === 'Platform' ? t(lang, 'مسؤول المنصة', 'Responsable de plateforme')
    : role === 'Branch' ? t(lang, 'مسؤول فرع', 'Responsable d’antenne') : t(lang, 'اللجنة المركزية', 'Commission centrale')
}

export default function AdminEditor({ editor, onDismiss }: { editor: Editor; onDismiss: () => void }) {
  const { lang, branches, busy, run } = useDesk()
  const text = (ar: string, fr: string) => t(lang, ar, fr)
  const dialog = useRef<HTMLDialogElement>(null)
  const [role, setRole] = useState<Role>('Platform')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const { kind, article } = editor
  const title = kind === 'user' ? text('إضافة عضو للفريق', 'Ajouter un membre')
    : kind === 'branch' ? text('إضافة فرع', 'Ajouter une antenne')
    : kind === 'institution' ? text('إضافة مؤسسة', 'Ajouter un établissement')
    : article ? text('تعديل المقال', 'Modifier l’article') : text('مقال جديد', 'Nouvel article')
  const description = kind === 'user' ? text('حدد بيانات الدخول ومهمة هذا العضو.', 'Définissez les accès et la mission de ce membre.')
    : kind === 'branch' ? text('أضف الفرع ليظهر عند إنشاء الحسابات وربط المؤسسات.', 'L’antenne sera disponible pour les comptes et les établissements.')
    : kind === 'institution' ? text('حدد المؤسسة والجامعة، ثم اربطها بفرع عند توفره.', 'Indiquez l’établissement, son université et son antenne si elle existe.')
    : text('اكتب المحتوى واختر إن كان سيظهر للطلبة.', 'Rédigez le contenu et choisissez s’il sera visible par les étudiants.')
  const submitLabel = kind === 'user' ? text('إنشاء الحساب', 'Créer le compte')
    : kind === 'branch' ? text('إضافة الفرع', 'Ajouter l’antenne')
    : kind === 'institution' ? text('إضافة المؤسسة', 'Ajouter l’établissement') : text('حفظ المقال', 'Enregistrer l’article')

  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    node?.querySelector<HTMLInputElement>('input:not([type="checkbox"]), textarea')?.focus()
    return () => { if (node?.open) node.close() }
  }, [])
  function dismiss() {
    if (busy) return
    dialog.current?.close()
    onDismiss()
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setError('')
    run(async current => {
      try {
        if (kind === 'user') await staff('users', { username: data.get('username'), password: data.get('password'), role,
          branchId: role === 'Branch' ? data.get('branchId') : null })
        else if (kind === 'branch') await staff('branches', { name: data.get('name') })
        else if (kind === 'institution') await staff('institutions', { name: data.get('name'), university: data.get('university'), branchId: data.get('branchId') || null })
        else await staff('guide/' + editor.id, { title: data.get('title'), body: data.get('body'), language: data.get('language'), published: data.has('published') }, 'PUT')
        if (current()) { dialog.current?.close(); onDismiss() }
      } catch (reason) {
        if (current()) setError((reason as Error).message)
        throw reason
      }
    })
  }
  const branchField = (required: boolean) => <Field label={text('الفرع', 'Antenne')}>
    <select name="branchId" required={required}><option value="">{required ? text('اختر الفرع', 'Choisir une antenne') : text('بدون فرع حاليا', 'Sans antenne pour le moment')}</option>
      {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
    </select>
  </Field>
  return <dialog ref={dialog} className="admin-editor" aria-labelledby="admin-editor-title" aria-describedby="admin-editor-description"
    onCancel={event => { event.preventDefault(); dismiss() }} onClick={event => {
      if (event.target !== event.currentTarget) return
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss()
    }}>
    <header className="admin-editor-heading"><div><h2 id="admin-editor-title">{title}</h2><p id="admin-editor-description">{description}</p></div>
      <button type="button" className="staff-icon-button" disabled={busy} aria-label={text('إغلاق', 'Fermer')} onClick={dismiss}>×</button>
    </header>
    <form data-testid={kind === 'user' ? 'users' : kind === 'branch' ? 'branches' : kind === 'institution' ? 'institutions' : 'guide'} onSubmit={submit}>
      <div className="admin-editor-body">
        {kind === 'user' && <>
          <Field label={text('اسم المستخدم', 'Identifiant')}><input name="username" required dir="ltr" autoComplete="off" pattern="[a-zA-Z0-9._\-]{3,100}" maxLength={100}/></Field>
          <p className="admin-field-help">{text('3 أحرف على الأقل. استخدم الأحرف اللاتينية أو الأرقام أو النقاط أو الشرطات.', 'Au moins 3 caractères : lettres latines, chiffres, points ou tirets.')}</p>
          <div className="field"><label htmlFor="admin-password">{text('كلمة المرور', 'Mot de passe')}</label><div className="admin-password"><input id="admin-password" name="password" type={showPassword ? 'text' : 'password'} dir="ltr" required minLength={12} maxLength={256} autoComplete="new-password"/><button type="button" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? text('إخفاء', 'Masquer') : text('إظهار', 'Afficher')}</button></div></div>
          <p className="admin-field-help">{text('12 حرفا على الأقل. شاركها مع صاحب الحساب فقط.', '12 caractères minimum. Communiquez-la uniquement au titulaire du compte.')}</p>
          <div className="field-grid"><Field label={text('المهمة', 'Mission')}><select name="role" value={role} onChange={event => setRole(event.target.value as Role)}>
            {(['Platform', 'Branch', 'Central'] as const).map(value => <option key={value} value={value}>{staffRoleLabel(value, lang)}</option>)}
          </select></Field>{role === 'Branch' && branchField(true)}</div>
          <p className="admin-role-help">{role === 'Branch' ? text('يرى الملفات المحالة إلى فرعه فقط.', 'Consulte uniquement les dossiers transmis à son antenne.') : role === 'Central' ? text('يتابع الملفات المحالة إلى اللجنة المركزية.', 'Suit les dossiers transmis à la commission centrale.') : text('يراجع الملفات المتاحة له ويدير حسابات الفريق.', 'Examine les dossiers autorisés et gère les comptes de l’équipe.')}</p>
          {role === 'Branch' && !branches.length && <Notice>{text('أضف فرعا من تبويب الفروع أولا.', 'Ajoutez d’abord une antenne dans l’onglet Antennes.')}</Notice>}
        </>}
        {kind === 'branch' && <Field label={text('اسم الفرع', 'Nom de l’antenne')}><input name="name" required maxLength={256}/></Field>}
        {kind === 'institution' && <>
          <Field label={text('اسم المؤسسة', 'Nom de l’établissement')}><input name="name" required maxLength={256}/></Field>
          <Field label={text('الجامعة', 'Université')}><input name="university" required maxLength={256}/></Field>
          {branchField(false)}<p className="admin-field-help">{text('ربط المؤسسة بفرع يتيح إحالة شكاياتها إلى فريقه.', 'Le rattachement permet de transmettre les plaintes à l’équipe de cette antenne.')}</p>
        </>}
        {kind === 'article' && <>
          <Field label={text('عنوان المقال', 'Titre de l’article')}><input name="title" required maxLength={256} defaultValue={article?.title}/></Field>
          <Field label={text('اللغة', 'Langue')}><select name="language" defaultValue={article?.language ?? lang}><option value="ar">العربية</option><option value="fr">Français</option><option value="zgh">ⵜⴰⵎⴰⵣⵉⵖⵜ</option></select></Field>
          <Field label={text('المحتوى', 'Contenu')}><textarea name="body" required rows={9} maxLength={20000} defaultValue={article?.body}/></Field>
          <label className="admin-publish-option"><input type="checkbox" name="published" defaultChecked={article?.published ?? false}/><span><b>{text('نشر المقال للطلبة', 'Publier pour les étudiants')}</b><small>{text('إذا لم تحدد هذا الخيار، يُحفظ المقال كمسودة.', 'Sans cette option, l’article reste un brouillon.')}</small></span></label>
        </>}
        {error && <Notice error>{error}</Notice>}
      </div>
      <footer className="admin-editor-footer"><button type="button" className="button secondary" disabled={busy} onClick={dismiss}>{text('إلغاء', 'Annuler')}</button><button type="submit" className="button primary" disabled={busy || (kind === 'user' && role === 'Branch' && !branches.length)}>{busy ? text('جار الحفظ…', 'Enregistrement…') : submitLabel}</button></footer>
    </form>
  </dialog>
}
