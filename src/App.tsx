import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

type Lang = 'ar' | 'fr' | 'zgh'
type View = 'home' | 'file' | 'track' | 'guide' | 'desk'
type Palette = 'forest' | 'indigo' | 'clay'
const icons = {
  home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
  file: 'M13 3H5v18h14V9l-6-6Zm0 0v6h6M8 14h8m-8 3h6',
  track: 'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9Zm-9-5v5l3 2',
  guide: 'M12 6C9 3 5 3 3 4v15c3-1 6-1 9 2 3-3 6-3 9-2V4c-2-1-6-1-9 2Zm0 0v15',
  desk: 'M3 7h18v14H3zM8 7V4h8v3M3 12h18m-11 0v3h4v-3',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  check: 'm5 12 4 4L19 6',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5',
  cap: 'm2 9 10-5 10 5-10 5L2 9Zm4 2v5c4 4 8 4 12 0v-5m4-2v7',
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8',
  monitor: 'M3 4h18v13H3zm5 17h8m-4-4v4',
  shield: 'm12 22 2-1c5-3 7-8 7-15l-9-4-9 4c0 7 2 12 7 15zM8 12l3 3 5-5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2a17 17 0 0 1 0 20 17 17 0 0 1 0-20Z',
  spark: 'M12 2v20M2 12h20M5 5l14 14M19 5 5 19',
  message: 'M4 4h16v13H9l-5 4zM8 8h8m-8 4h5',
}
function Icon({name, size = 20}: {name: keyof typeof icons; size?: number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>
}
const views: View[] = ['home','file','track','guide','desk']
const query = new URLSearchParams(location.search)
const startView = query.get('view') as View
const startLang = query.get('lang') as Lang
const sampleNumber = 'T7K4-M9XQ'
const sampleCode = '274913'
const emptyForm = {category:'', university:'', institution:'', sensitive:false, branch:false, title:'', description:'', attachments:[] as string[], contact:'', name:'', phone:'', identity:false, code:'', confirm:''}

export default function App() {
  const [view, setView] = useState<View>(views.includes(startView) ? startView : 'home')
  const [lang, setLang] = useState<Lang>(['ar','fr','zgh'].includes(startLang) ? startLang : 'ar')
  const [palette, setPalette] = useState<Palette>('forest')
  const [menu, setMenu] = useState(false)
  const [step, setStep] = useState(0)
  const [categoryIndex, setCategoryIndex] = useState(-1)
  const [form, setForm] = useState(emptyForm)
  const [receipt, setReceipt] = useState('')
  const [trackNumber, setTrackNumber] = useState('')
  const [trackCode, setTrackCode] = useState('')
  const [tracked, setTracked] = useState(query.get('demo') === '1' ? sampleNumber : '')
  const [error, setError] = useState('')
  const [guideIndex, setGuideIndex] = useState(0)
  const [deskIndex, setDeskIndex] = useState(0)
  const t = (ar: string, fr: string, zgh = fr) => lang === 'ar' ? ar : lang === 'fr' ? fr : zgh
  const pages = [t('الرئيسية','Accueil','ⴰⵙⵏⵓⴱⴳ'),t('قدّم شكاية','Déposer une plainte','ⴰⵔⵔⴰ ⵏ ⵓⵛⴽⵉ'),t('تتبّع ملفك','Suivre mon dossier','ⴰⴹⴼⴰⵕ ⵏ ⵓⴷⵓⵙⵉ'),t('دليل الحقوق','Guide des droits','ⴰⵎⵏⵉⵔ ⵏ ⵉⵣⵔⴼⴰⵏ'),t('مكتب المتابعة','Bureau de suivi','ⴰⵎⴽⴰⵏ ⵏ ⵓⴹⴼⴰⵕ')]
  const categories = [
    {ar:'بيداغوجي',fr:'Pédagogie',zgh:'ⴰⵙⵍⵎⴷ',icon:'cap', help:t('النتائج، النقط والامتحانات','Résultats, notes et examens','ⵉⴳⵎⴰⴹ ⴷ ⵉⵔⵉⵎⵏ')},
    {ar:'إداري',fr:'Administration',zgh:'ⵜⴰⴷⴱⵍⴰ',icon:'file',help:t('التسجيل، الشواهد والملفات','Inscriptions, attestations et dossiers','ⴰⵣⵎⵎⴻⵎ ⴷ ⵉⴷⵓⵙⵉⵜⵏ')},
    {ar:'اجتماعي',fr:'Vie étudiante',zgh:'ⵜⵓⴷⵔⵜ ⵏ ⵉⵏⵍⵎⴰⴷⵏ',icon:'people',help:t('المنحة، السكن والإطعام','Bourse, logement et restauration','ⵜⵉⵍⵍⵉ ⴷ ⵜⵓⵣⴷⵓⵖⵜ')},
    {ar:'بنية تحتية',fr:'Infrastructures',zgh:'ⵜⴰⵙⴷⴷⵉⵜ',icon:'layers',help:t('القاعات، المكتبات والولوجيات','Salles, bibliothèques et accessibilité','ⵜⵉⵙⵓⴽⴰ ⴷ ⵜⴱⴹⵉⵡⵉⵏ')},
    {ar:'خدمات رقمية',fr:'Services numériques',zgh:'ⵜⵉⵏⴰⴼⵓⵜⵉⵏ ⵜⵉⵎⴹⵉⵏⵉⵏ',icon:'monitor',help:t('المنصات والحسابات الجامعية','Plateformes et comptes universitaires','ⵜⵉⵙⵉⵍⴰ ⴷ ⵉⵎⵉⴹⴰⵏⵏ')},
    {ar:'توجيه وإدماج',fr:'Orientation et insertion',zgh:'ⴰⵙⵏⵉⵍ ⴷ ⵓⵙⵙⵉⴷⴼ',icon:'spark',help:t('الماستر، التداريب والإدماج','Masters, stages et insertion','ⴰⵎⴰⵙⵜⵉⵔ ⴷ ⵉⵙⵉⵍⵖⵏ')},
    {ar:'حقوق وكرامة',fr:'Droits et dignité',zgh:'ⵉⵣⵔⴼⴰⵏ ⴷ ⵡⴰⵏⵓ',icon:'shield',help:t('التمييز والتحرش وسوء المعاملة','Discrimination, harcèlement et maltraitance','ⴰⵙⵏⵓⵎⵍ ⴷ ⵓⵣⴰⴳⵯⵣ')},
  ] as const
  const categoryLabel = (index: number) => categories[index][lang]
  const set = <K extends keyof typeof emptyForm,>(key: K, value: (typeof emptyForm)[K]) => setForm(previous => ({...previous, [key]:value}))
  const demo = t('نموذج تجريبي ببيانات وهمية','Prototype avec données fictives','ⵜⴰⵎⴷⵢⴰⵣⵜ ⵙ ⵉⵙⴼⴽⴰ ⵏ ⵓⵔⵎⴰⵙ')
  const org = t('منظمة التجديد الطلابي','Organisation du Renouveau Étudiant','ⵜⴰⵙⵓⴷⵓⵜ ⵏ ⵓⵙⵎⴰⵢⵏⵓ ⴰⵏⵍⵎⴰⴷ')
  const disclaimer = t('مبادرة مدنية غير رسمية من منظمة التجديد الطلابي. نلتزم بالرد والمتابعة، وتبقى نتيجة الملف رهينة بالجهة المختصة. تبقى المساطر الإدارية والقضائية متاحة.','Initiative citoyenne de l’Organisation du Renouveau Étudiant, sans agrément de l’État. Nous nous engageons à répondre et à suivre votre dossier, sans garantie de résultat. Les démarches administratives et judiciaires restent accessibles.','ⵜⴰⵎⵙⴽⴰⵔⵜ ⵜⴰⵎⴰⴷⴰⵏⵜ. ⵏⵜⵜⴹⴼⴰⵕ ⵉⴷⵓⵙⵉⵜⵏ ⵏ ⵉⵏⵍⵎⴰⴷⵏ.')
  const go = (next: View) => {setView(next); setMenu(false); setError(''); window.scrollTo(0,0)}
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.dataset.palette = palette
    const url = new URL(location.href)
    url.searchParams.set('view',view)
    url.searchParams.set('lang',lang)
    history.replaceState(null,'',url)
  },[view,lang,palette])
  const action = (label: string, next: View, variant='primary') => <button type="button" className={'button '+variant+(next==='file'?' filing-cta':'')} onClick={() => go(next)}>{label}<Icon name="arrow" size={17}/></button>
  const head = (title: string, sub: string, eyebrow: string) => <header className="page-intro"><div className="eyebrow"><span/>{eyebrow}</div><h1>{title}</h1><p>{sub}</p></header>
  const demoStatus = t('قيد المراجعة','En cours d’examen','ⴷⴳ ⵓⵙⵙⵉⵔⵎ')
  function progressCard() {
    return <div className="hero-visual" aria-hidden="true"><svg className="orbit" viewBox="0 0 410 370" fill="none"><ellipse cx="205" cy="185" rx="197" ry="116" transform="rotate(-29 205 185)"/><ellipse cx="205" cy="185" rx="199" ry="142" transform="rotate(-29 205 185)"/><ellipse cx="205" cy="185" rx="200" ry="168" transform="rotate(-29 205 185)"/></svg><span className="hero-spark"><Icon name="spark" size={36}/></span><div className="visual-card"><div className="visual-head"><div className="icon-box"><Icon name="file"/></div><div><b>{t('ملف شكاية','Dossier étudiant','ⴰⴷⵓⵙⵉ ⵏ ⵓⵛⴽⵉ')}</b><div className="mono" dir="ltr">{sampleNumber}</div></div><span className="badge">{demoStatus}</span></div><div className="visual-steps"><div><span className="visual-check"><Icon name="check" size={14}/></span>{t('تم فتح الملف','Dossier ouvert','ⵉⵔⵥⵎ ⵓⴷⵓⵙⵉ')}</div><div><span className="visual-current"/>{t('مراجعة الشكاية','Examen de la plainte','ⴰⵙⵙⵉⵔⵎ ⵏ ⵓⵛⴽⵉ')}</div><div className="muted"><span className="visual-pending"/>{t('متابعة الملف','Suivi du dossier','ⴰⴹⴼⴰⵕ ⵏ ⵓⴷⵓⵙⵉ')}</div></div></div></div>
  }
  function home() {
    const steps = [
      [t('قدّم الشكاية','Déposer','ⴰⵔⵔⴰ'),t('اختر المجال وأخبرنا بما حدث.','Choisissez le sujet et décrivez la situation.','ⵙⵜⵉ ⴰⵙⴳⵔ ⵜⵙⵙⴼⵔⵓⴷ ⵜⵉⵎⵙⴰⵍ.')],
      [t('احتفظ برقم التتبع','Conserver le numéro','ⵃⴹⵓ ⵓⵟⵟⵓⵏ'),t('ستحصل على رقم ملف تستخدمه مع رمزك السري.','Utilisez votre numéro de dossier et votre code secret.','ⵙⵙⵎⵔⵙ ⵓⵟⵟⵓⵏ ⴷ ⵜⴰⵙⴰⵔⵓⵜ.')],
      [t('تابع المستجدات','Suivre les mises à jour','ⴹⴼⵕ ⵉⵎⴰⵢⵏⵓⵜⵏ'),t('اطّلع على حالة الملف ورسائل فريق المتابعة.','Consultez le statut et les messages de l’équipe.','ⵥⵕ ⴰⴷⴷⴰⴷ ⴷ ⵜⵉⵔⵔⴰⵜⵉⵏ.')],
    ]
    return <><section className="hero"><div className="hero-content"><div className="eyebrow"><span/>{t('المنصة الوطنية لشكايات الطلبة','Plateforme nationale des plaintes étudiantes','ⵜⴰⵙⵉⵍⴰ ⵜⴰⵏⴰⵎⵓⵔⵜ ⵏ ⵉⵛⴽⴰⵏ ⵏ ⵉⵏⵍⵎⴰⴷⵏ')}</div><h1>{t('صوتك مسموع.','Votre voix compte.','ⴰⵡⴰⵍ ⵏⵏⴽ ⵉⵜⵜⵓⵙⵍⵍⴰ.')}<br/><em>{t('وملفك متابَع.','Votre dossier est suivi.','ⴰⴷⵓⵙⵉ ⵏⵏⴽ ⵉⵜⵜⵓⴹⴼⴰⵕ.')}</em></h1><p>{t('فضاء لكل طالب وطالبة في المغرب لتقديم الشكايات الجامعية، ومعرفة الإجراءات المتاحة، ومتابعة الملف خطوة بخطوة.','Un espace ouvert à tous les étudiants du Maroc pour signaler un problème, connaître les démarches et suivre leur dossier.','ⴰⵎⴽⴰⵏ ⵉ ⵉⵏⵍⵎⴰⴷⵏ ⵏ ⵍⵎⵖⵔⵉⴱ ⵉ ⵓⵔⵔⴰ ⵏ ⵓⵛⴽⵉ ⴷ ⵓⴹⴼⴰⵕ ⵏ ⵓⴷⵓⵙⵉ.')}</p><div className="actions">{action(pages[1],'file')}{action(pages[2],'track','hero-secondary')}</div></div>{progressCard()}</section>
      <section className="section"><div className="section-heading"><div className="eyebrow"><span/>{t('مجالات الشكايات','Sujets de plainte','ⵉⵙⴳⵔⵏ ⵏ ⵉⵛⴽⴰⵏ')}</div><h2>{t('ما موضوع شكايتك؟','Quel est le sujet de votre plainte ?','ⵎⴰ ⵉⴳⴰ ⵓⵙⴳⵔ ⵏ ⵓⵛⴽⵉ ⵏⵏⴽ?')}</h2><p>{t('اختر المجال الأقرب لوضعيتك لبدء تقديم الشكاية.','Choisissez le sujet pour commencer.','ⵙⵜⵉ ⴰⵙⴳⵔ ⵏ ⵓⵛⴽⵉ ⵏⵏⴽ.')}</p></div><div className="category-grid">{categories.map((category,index)=><button className="category-card" key={category.ar} onClick={()=>{setCategoryIndex(index);setStep(0);setForm(emptyForm);setReceipt('');go('file')}}><span className="icon-box"><Icon name={category.icon}/></span><span className="category-text"><strong>{categoryLabel(index)}</strong><small>{category.help}</small></span><span className="category-arrow"><Icon name="arrow" size={16}/></span></button>)}</div></section>
      <section className="section process">
        <div className="section-heading">
          <div className="eyebrow"><span/>{t('مسار الشكاية','Parcours de la plainte','ⴰⴱⵔⵉⴷ ⵏ ⵓⵛⴽⵉ')}</div>
          <h2>{t('كيف تشتغل المنصة؟','Comment ça marche ?','ⵎⴰⵎⴽ ⵜⵙⵡⵓⵔⵉ ⵜⵙⵉⵍⴰ?')}</h2>
        </div>
        <ol className="process-grid">{steps.map(([title,detail],index)=><li key={title}><span className="step-number">0{index+1}</span><h3>{title}</h3><p>{detail}</p></li>)}</ol>
      </section>
      <section className="section mission">
        <div>
          <div className="eyebrow"><span/>{t('عن المبادرة','L’initiative','ⵜⴰⵎⵙⴽⴰⵔⵜ')}</div>
          <h2>{t('مرافقة لجميع الطلبة','Accompagner tous les étudiants','ⴰⴷⵀⴰⵍ ⵏ ⵉⵏⵍⵎⴰⴷⵏ ⴰⴽⴽⵯ')}</h2>
          <p>{t('تهدف هذه المبادرة من منظمة التجديد الطلابي إلى مساعدة الطلبة على فهم حقوقهم، وتحديد الجهة المعنية، ومتابعة شكاياتهم. وهي مفتوحة لجميع الطلبة، سواء كانوا أعضاء في المنظمة أم لا.','Cette initiative de l’Organisation du Renouveau Étudiant vise à aider les étudiants à comprendre leurs droits, à identifier le service compétent et à suivre leur plainte. Elle est ouverte à tous les étudiants, membres ou non de l’organisation.','ⵜⵙⴽⵔ ⵜⵙⵓⴷⵓⵜ ⵏ ⵓⵙⵎⴰⵢⵏⵓ ⴰⵏⵍⵎⴰⴷ ⵜⴰⵎⵙⴽⴰⵔⵜ ⴰⴷ ⵉ ⵓⴷⵀⴰⵍ ⵏ ⵉⵏⵍⵎⴰⴷⵏ ⴰⴽⴽⵯ ⴳ ⵓⴹⴼⴰⵕ ⵏ ⵉⵛⴽⴰⵏ ⵏⵏⵙⵏ.')}</p>
        </div>
        <div className="mission-privacy">
          <span className="icon-box"><Icon name="shield"/></span>
          <h3>{t('خصوصية ملفك','Confidentialité de votre dossier','ⵜⵓⴼⴼⵔⴰ ⵏ ⵓⴷⵓⵙⵉ ⵏⵏⴽ')}</h3>
          <p>{t('في هذا النموذج، استخدم بيانات وهمية فقط. تبقى المدخلات في الصفحة طوال الجلسة.','Pour essayer le prototype, utilisez des données fictives. Vos saisies restent dans la page pendant la session.','ⵙⵙⵎⵔⵙ ⵉⵙⴼⴽⴰ ⵏ ⵓⵔⵎⴰⵙ ⴳ ⵜⵎⴷⵢⴰⵣⵜ ⴰⴷ.')}</p>
        </div>
      </section>
      <section className="section closing">
        <div>
          <h2>{t('هل تواجه مشكلة في جامعتك؟','Une difficulté à l’université ?','ⵉⵍⵍⴰ ⵓⴳⵓⵔ ⴳ ⵜⵙⴷⴰⵡⵉⵜ?')}</h2>
          <p>{t('قدّم شكايتك أو اطّلع على الإجراءات المتاحة.','Déposez une plainte ou consultez les démarches à votre disposition.','ⴰⵔⴰ ⴰⵛⴽⵉ ⵏⵖ ⵥⵕ ⵜⵉⵙⵓⵔⵉⵏ.')}</p>
        </div>
        <div className="actions">{action(pages[1],'file')}{action(pages[3],'guide','hero-secondary')}</div>
      </section>
    </>
  }
  const fileSteps = [t('المشكل والمؤسسة','Problème et établissement','ⴰⴳⵓⵔ ⴷ ⵜⵎⵙⵏⵉⵜ'),t('تفاصيل الشكاية','Détails de la plainte','ⵜⵉⴼⵔⴰⵜⵉⵏ ⵏ ⵓⵛⴽⵉ'),t('الجواب والحماية','Réponse et protection','ⵜⴰⵎⵔⴰⵔⵓⵜ ⴷ ⵓⵎⵎⵙⵜⵏ')]
  const numberLabel = t('رقم التتبع','Numéro de suivi','ⵓⵟⵟⵓⵏ ⵏ ⵓⴹⴼⴰⵕ')
  const codeLabel = t('الرمز السري','Code secret','ⵜⴰⵙⴰⵔⵓⵜ ⵜⵓⴼⴼⵉⵔⵜ')
  const label = (name: string, field: ReactNode) => <label className="field"><span>{name}</span>{field}</label>
  function submitFile(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (step === 0) {
      if (categoryIndex < 0) return setError(t('اختر نوع المشكل.','Choisissez un sujet.','ⵙⵜⵉ ⴰⵙⴳⵔ.'))
      if (!form.university || !form.institution.trim()) return setError(t('حدد الجامعة والمؤسسة.','Précisez l’université et l’établissement.','ⵙⵜⵉ ⵜⴰⵙⴷⴰⵡⵉⵜ ⴷ ⵜⵎⵙⵏⵉⵜ.'))
      setStep(1)
      return
    }
    if (step === 1) {
      if (!form.title.trim()) return setError(t('اكتب عنواناً قصيراً.','Saisissez un titre court.','ⴰⵔⴰ ⴰⵣⵡⵍ ⴰⴳⵣⵣⵓⵍ.'))
      if (form.description.trim().length < 15) return setError(t('اشرح ما وقع في 15 حرفاً على الأقل.','Décrivez les faits en 15 caractères minimum.','ⵙⵙⴼⵔⵓ ⵎⴰ ⵉⵊⵕⴰⵏ ⵙ 15 ⵏ ⵉⵙⴽⴽⵉⵍⵏ ⵓⴳⴰⵔ.'))
      setStep(2)
      return
    }
    if (!form.contact) return setError(t('اختر كيف نوصل إليك الجواب.','Choisissez comment recevoir la réponse.','ⵙⵜⵉ ⵎⴰⵎⴽ ⴰⴷ ⵜⴰⵎⵥⴷ ⵜⴰⵎⵔⴰⵔⵓⵜ.'))
    if (form.contact === 'phone' && form.phone.replace(/\D/g,'').length < 10) return setError(t('أدخل رقم هاتف من 10 أرقام على الأقل.','Saisissez au moins 10 chiffres pour le téléphone.','ⴰⵔⴰ 10 ⵏ ⵉⵣⵡⵉⵍⵏ ⵏ ⵓⵜⵉⵍⵉⴼⵓⵏ ⵏⵖ ⵓⴳⴰⵔ.'))
    const pin = form.code
    if (!/^\d{6}$/.test(pin)) return setError(t('الرمز السري يتكون من 6 أرقام.','Le code secret doit contenir exactement 6 chiffres.','ⵜⴰⵙⴰⵔⵓⵜ ⵙ 6 ⵏ ⵉⵣⵡⵉⵍⵏ.'))
    if (/^(\d)\1{5}$/.test(pin) || '01234567890'.includes(pin) || '09876543210'.includes(pin)) {
      return setError(t('هذا الرمز سهل التخمين. تجنب الأرقام المتكررة أو المتتابعة.','Ce code est facile à deviner. Évitez les chiffres identiques ou consécutifs.','ⵙⵜⵉ ⵜⴰⵙⴰⵔⵓⵜ ⵢⴰⴹⵏ ⵙ ⵉⵣⵡⵉⵍⵏ ⵉⵎⵣⴰⵔⴰⵢⵏ.'))
    }
    if (pin !== form.confirm) return setError(t('الرمزان غير متطابقين.','Les deux codes ne correspondent pas.','ⵎⵣⴰⵔⴰⵢⵏⵜ ⵜⵙⵓⵔⴰ.'))
    const alphabet = 'ABCDEFGHJKMNPQRTUVWXY2346789'
    const chars = Array.from(crypto.getRandomValues(new Uint32Array(8)),value=>alphabet[value % alphabet.length]).join('')
    setReceipt(chars.slice(0,4)+'-'+chars.slice(4))
  }
  function filing() {
    if (receipt) return <>{head(t('تم استلام الشكاية','Plainte enregistrée','ⵉⵜⵜⵡⴰⵔⴰ ⵓⵛⴽⵉ'),demo,pages[1])}<section className="panel receipt"><span className="icon-box"><Icon name="check"/></span><h2>{numberLabel}</h2><div className="receipt-number mono" dir="ltr">{receipt}</div><p>{t('احتفظ بهذا الرقم واستخدمه مع رمزك السري. يعمل هذا الإيصال حتى تحديث الصفحة.','Conservez ce numéro et votre code secret. Ce reçu fonctionne jusqu’au rechargement de la page.','ⵃⴹⵓ ⵓⵟⵟⵓⵏ ⴷ ⵜⴰⵙⴰⵔⵓⵜ ⵏⵏⴽ.')}</p><button className="button primary" onClick={()=>{setTrackNumber(receipt);setTrackCode('');setTracked('');go('track')}}>{pages[2]}</button></section></>
    const universityOptions = [
      ['جامعة محمد الخامس، الرباط','Université Mohammed V, Rabat','ⵎⵓⵃⵎⵎⴷ V, ⵕⴱⴰⵟ'],
      ['جامعة الحسن الثاني، الدار البيضاء','Université Hassan II, Casablanca','ⵃⴰⵙⴰⵏ II, ⴰⵏⴼⴰ'],
      ['جامعة القاضي عياض، مراكش','Université Cadi Ayyad, Marrakech','ⵇⴰⴹⵉ ⵄⵉⵢⴰⴹ, ⵎⵕⵕⴰⴽⵛ'],
      ['جامعة سيدي محمد بن عبد الله، فاس','Université Sidi Mohamed Ben Abdellah, Fès','ⵙⵉⴷⵉ ⵎⵓⵃⵎⵎⴷ ⴱⵏ ⵄⴱⴷⵍⵍⴰⵀ, ⴼⴰⵙ'],
      ['جامعة ابن زهر، أكادير','Université Ibn Zohr, Agadir','ⵉⴱⵏ ⵣⵓⵀⵔ, ⴰⴳⴰⴷⵉⵔ'],
      ['جامعة محمد الأول، وجدة','Université Mohammed Premier, Oujda','ⵎⵓⵃⵎⵎⴷ I, ⵡⵊⴷⴰ'],
      ['جامعة عبد المالك السعدي، تطوان','Université Abdelmalek Essaâdi, Tétouan','ⵄⴱⴷ ⵍⵎⴰⵍⵉⴽ ⵙⵙⵄⴷⵉ, ⵜⵉⵟⵟⴰⵡⵉⵏ'],
      ['جامعة مولاي إسماعيل، مكناس','Université Moulay Ismaïl, Meknès','ⵎⵓⵍⴰⵢ ⵉⵙⵎⴰⵄⵉⵍ, ⵎⴽⵏⴰⵙ'],
      ['جامعة ابن طفيل، القنيطرة','Université Ibn Tofaïl, Kénitra','ⵉⴱⵏ ⵟⵓⴼⴰⵢⵍ, ⵇⵏⵉⵟⵕⴰ'],
      ['جامعة الحسن الأول، سطات','Université Hassan Premier, Settat','ⵃⴰⵙⴰⵏ I, ⵙⵟⵟⴰⵜ'],
      ['جامعة شعيب الدكالي، الجديدة','Université Chouaïb Doukkali, El Jadida','ⵛⵓⵄⴰⵢⴱ ⴷⴷⵓⴽⴽⴰⵍⵉ, ⵊⴷⵉⴷⴰ'],
      ['جامعة السلطان مولاي سليمان، بني ملال','Université Sultan Moulay Slimane, Béni Mellal','ⵙⵙⵍⵟⴰⵏ ⵎⵓⵍⴰⵢ ⵙⵍⵉⵎⴰⵏ, ⴱⵏⵉ ⵎⵍⵍⴰⵍ'],
    ]
    const problem = t('ما نوع المشكل؟','Quel problème rencontrez-vous ?','ⵎⴰ ⵉⴳⴰ ⵓⴳⵓⵔ?')
    const reply = t('كيف نوصل إليك الجواب؟','Comment souhaitez-vous recevoir la réponse ?','ⵎⴰⵎⴽ ⴰⴷ ⵜⴰⵎⵥⴷ ⵜⴰⵎⵔⴰⵔⵓⵜ?')
    return <>{head(pages[1],t('أخبرنا بما حدث في ثلاث خطوات. استخدم بيانات وهمية في هذا النموذج.','Décrivez la situation en trois étapes avec des données fictives.','ⵙⵙⴼⵔⵓ ⵜⵉⵎⵙⴰⵍ ⵙ ⴽⵕⴰⴹ ⵏ ⵜⵙⵓⵔⵉⵏ.'),t('فضاء الطالب','Espace étudiant','ⴰⵎⴽⴰⵏ ⵏ ⵓⵏⵍⵎⴰⴷ'))}<div className="layout"><form className="panel form-panel" noValidate onChange={()=>setError('')} onSubmit={submitFile}><ol className="stepper">{fileSteps.map((name,index)=><li key={name} className={index<=step?'active':''} aria-current={index===step?'step':undefined}><span>{index<step?<Icon name="check" size={14}/>:index+1}</span>{name}</li>)}</ol><h2>{fileSteps[step]}</h2>
    {step===0&&<>
      <h3>{problem}</h3>
      <div className="picker" role="group" aria-label={problem}>{categories.map((item,index)=>
        <button type="button" key={item.ar} aria-pressed={index===categoryIndex} className={index===categoryIndex?'selected':''} onClick={()=>{
          setCategoryIndex(index)
          if(index!==6) setForm(previous=>({...previous,sensitive:false,branch:false}))
          setError('')
        }}><Icon name={item.icon}/>{categoryLabel(index)}</button>
      )}</div>
      {categoryIndex>=0&&<p className="muted">{categories[categoryIndex].help}</p>}
      {categoryIndex===6&&<>
        <label className="choice"><input type="checkbox" checked={form.sensitive} onChange={e=>set('sensitive',e.target.checked)}/>{t('هذه حالة حساسة (تحرش أو عنف)','Cette situation est sensible (harcèlement ou violence)','ⵉⵇⵇⵙ ⵓⴷⵓⵙⵉ ⴰⴷ (ⴰⴽⵔⴼ ⵏⵖ ⵜⴰⴽⵕⵓⴹⵜ)')}</label>
        <p className="muted">{t('اختر هذا الخيار لطلب حصر الاطلاع على الشكاية في عدد محدود من الأشخاص.','Cochez cette case pour demander un accès restreint au dossier.','ⵙⵜⵉ ⴰⴷ ⵜⵙⵓⵜⵔⴷ ⴰⴽⵛⵓⵎ ⵉⵎⵥⵉⵢⵏ ⵖⵔ ⵓⴷⵓⵙⵉ.')}</p>
        <label className="choice"><input type="checkbox" checked={form.branch} onChange={e=>set('branch',e.target.checked)}/>{t('أوافق على أن يطّلع فرع المنظمة في مؤسستي على الشكاية','J’autorise la section locale de mon établissement à consulter ce dossier','ⵇⴱⵍⵖ ⴰⴽⵛⵓⵎ ⵏ ⵜⵙⴳⴰ ⵏ ⵜⵎⵙⵏⵉⵜ ⵉⵏⵓ ⵖⵔ ⵓⴷⵓⵙⵉ')}</label>
      </>}
      <div className="field-grid">{label(t('الجامعة','Université','ⵜⴰⵙⴷⴰⵡⵉⵜ'),<select required value={form.university} onChange={e=>set('university',e.target.value)}><option value="">{t('اختر الجامعة','Choisissez une université','ⵙⵜⵉ ⵜⴰⵙⴷⴰⵡⵉⵜ')}</option>{universityOptions.map(([ar,fr,zgh])=><option key={ar} value={ar}>{t(ar,fr,zgh)}</option>)}</select>)}{label(t('المؤسسة','Établissement','ⵜⴰⵎⵙⵏⵉⵜ'),<input required value={form.institution} onChange={e=>set('institution',e.target.value)} placeholder={t('مثال: كلية العلوم','Ex. Faculté des sciences','ⴰⵎⴷⵢⴰ ⵜⴰⵎⵙⵏⵉⵜ ⵏ ⵜⵎⴰⵙⵙⴰⵏⵉⵏ')}/>)}</div>
    </>}
    {step===1&&<>
      {label(t('عنوان مختصر','Titre court','ⴰⵣⵡⵍ ⴰⴳⵣⵣⵓⵍ'),<input required maxLength={80} placeholder={t('مثلاً: نقطة ناقصة في مادة','Ex. Une note manque dans une matière','ⴰⵎⴷⵢⴰ ⵜⴰⵏⵇⵇⵉⴹⵜ ⵉⵅⵚⵚⴰⵏ')} value={form.title} onChange={e=>set('title',e.target.value)}/>)}
      {label(t('ماذا وقع؟','Que s’est-il passé ?','ⵎⴰ ⵉⵊⵕⴰⵏ?'),<textarea required aria-describedby="facts-help" minLength={15} rows={6} value={form.description} onChange={e=>set('description',e.target.value)} />)}
      <p id="facts-help" className="muted">{t('متى وأين، وما الذي طلبته من الإدارة إن سبق أن تواصلت معها.','Quand et où ? Si vous avez déjà contacté l’administration, qu’avez-vous demandé ?','ⵎⴰⵏⴰⴳ ⴷ ⵎⴰⵏⵉ? ⵎⴰ ⵜⵙⵓⵜⵔⴷ ⵖⵔ ⵜⴷⴱⵍⴰ?')}</p>
      {label(t('وثائق أو صور (اختياري)','Documents ou images (facultatif)','ⵜⵉⵙⵎⴰⵏⵉⵏ ⵏⵖ ⵜⵉⵡⵍⴰⴼⵉⵏ'),<input type="file" multiple accept=".pdf,image/*" onChange={e=>set('attachments',Array.from(e.target.files??[],file=>file.name))}/>)}
      <p className="muted">{t('يحتفظ النموذج بأسماء الملفات فقط في ذاكرة الصفحة.','Seuls les noms des fichiers restent en mémoire sur cette page.','ⵉⵙⵎⴰⵡⵏ ⵏ ⵉⴼⵓⵢⵍⴰ ⴽⴰ ⴰⴷ ⵉⵜⵜⵖⵉⵎⴰⵏ ⴳ ⵜⵙⵏⴰ ⴰⴷ.')}</p>
      {form.attachments.length>0&&<p className="muted">{form.attachments.join(lang==='ar'?'، ':', ')}</p>}
    </>}
    {step===2&&<>
      <h3>{reply}</h3>
      <div className="picker field-grid" role="group" aria-label={reply}>
        {(['platform','phone'] as const).map(mode=><button key={mode} type="button" aria-pressed={form.contact===mode} className={form.contact===mode?'selected':''} onClick={()=>{set('contact',mode);setError('')}}>
          {mode==='platform'?t('عبر المنصة فقط','Via la plateforme','ⵙ ⵜⵙⵉⵍⴰ ⴽⴰ'):t('عبر المنصة والهاتف','Via la plateforme et par téléphone','ⵙ ⵜⵙⵉⵍⴰ ⴷ ⵓⵜⵉⵍⵉⴼⵓⵏ')}
        </button>)}
      </div>
      {form.contact==='phone'&&<div className="field-grid">
        {label(t('رقم الهاتف','Téléphone','ⴰⵜⵉⵍⵉⴼⵓⵏ'),<input type="tel" dir="ltr" required placeholder="0600 555 000" value={form.phone} onChange={e=>set('phone',e.target.value)}/>)}
        {label(t('الاسم (اختياري)','Nom (facultatif)','ⵉⵙⵎ'),<input value={form.name} onChange={e=>set('name',e.target.value)}/>)}
      </div>}
      <label className="choice"><input type="checkbox" checked={form.identity} onChange={e=>set('identity',e.target.checked)}/>{t('أوافق على مشاركة هويتي مع الإدارة المعنية عند الحاجة','J’autorise la communication de mon identité à l’administration concernée si nécessaire','ⵇⴱⵍⵖ ⴰⴱⵟⵟⵓ ⵏ ⵜⵎⴰⴳⵉⵜ ⵉⵏⵓ ⴷ ⵜⴷⴱⵍⴰ')}</label>
      <p className="muted">{t('دون موافقتك، تراسل المنظمة الإدارة دون ذكر هويتك.','Sans votre accord, l’organisation écrit à l’administration sans révéler votre identité.','ⵎⴽ ⵓⵔ ⵜⵇⴱⵉⵍⴷ، ⵜⴰⵙⵓⴷⵓⵜ ⴰⴷ ⵜⴰⵣⵏ ⵉ ⵜⴷⴱⵍⴰ ⴱⵍⴰ ⵉⵙⵎ ⵏⵏⴽ.')}</p>
      <h3>{t('اختر رمزك السري','Choisissez votre code secret','ⵙⵜⵉ ⵜⴰⵙⴰⵔⵓⵜ ⵏⵏⴽ')}</h3>
      <p className="muted">{t('ستحتاج إلى هذه الأرقام الستة مع رقم التتبع لفتح ملفك.','Pour consulter votre dossier, utilisez ces six chiffres avec le numéro de suivi.','ⵙⵙⵎⵔⵙ 6 ⵏ ⵉⵣⵡⵉⵍⵏ ⴷ ⵓⵟⵟⵓⵏ ⵏ ⵓⴹⴼⴰⵕ.')}</p>
      <div className="field-grid">{label(codeLabel,<input autoComplete="off" required dir="ltr" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={form.code} onChange={e=>set('code',e.target.value)}/>)}{label(t('تأكيد الرمز السري','Confirmez le code secret','ⵙⵙⵉⴷⴷ ⵜⴰⵙⴰⵔⵓⵜ'),<input autoComplete="off" required dir="ltr" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={form.confirm} onChange={e=>set('confirm',e.target.value)}/>)}</div>
      {form.contact!=='phone'&&<p className="callout">{t('احفظ رمزك جيداً. إذا نسيته دون أن ترفق رقم هاتف، فلن تتمكن من استرجاعه وستحتاج إلى تقديم شكاية جديدة.','Gardez votre code. Si vous l’oubliez sans avoir fourni de téléphone, vous devrez déposer une nouvelle plainte car le code sera irrécupérable.','ⵃⴹⵓ ⵜⴰⵙⴰⵔⵓⵜ. ⵎⴽ ⵜⵜⵓⴷ ⵜⵜ ⴱⵍⴰ ⵓⵟⵟⵓⵏ ⵏ ⵓⵜⵉⵍⵉⴼⵓⵏ، ⵓⵔ ⵜⵣⵎⵉⵔⴷ ⴰⴷ ⵜⵜ ⵜⵔⴰⵔⴷ. ⵉⵇⵇⴰⵏ ⴷ ⵓⵛⴽⵉ ⴰⵎⴰⵢⵏⵓ.')}</p>}
      <p className="muted">{t('هذا النموذج يعمل في ذاكرة الصفحة فقط ولا يتيح استرجاع الرمز.','Ce prototype fonctionne en mémoire sur cette page, sans récupération de code.','ⵜⴰⵎⴷⵢⴰⵣⵜ ⴰⴷ ⴳ ⵜⵙⵏⴰ ⴰⴷ ⴽⴰ. ⵓⵔ ⵜⵣⵎⵉⵔⴷ ⴰⴷ ⵜⵔⴰⵔⴷ ⵜⴰⵙⴰⵔⵓⵜ.')}</p>
    </>}
    {error&&<p role="alert" className="error">{error}</p>}<div className="form-actions">{step===0?<button type="button" className="button secondary" onClick={()=>{setCategoryIndex(-1);setForm(emptyForm);go('home')}}>{t('إلغاء','Annuler','ⵙⵔⵖ')}</button>:<button type="button" className="button secondary" onClick={()=>{setStep(step-1);setError('')}}>{t('رجوع','Retour','ⴰⵖⵓⵍ')}</button>}<button className="button primary">{step<2?t('الخطوة التالية','Étape suivante','ⵜⴰⵙⵓⵔⵜ ⵉⴷⴷⴰⵏ'):t('إرسال الشكاية','Envoyer la plainte','ⴰⵣⴰⵏ ⵏ ⵓⵛⴽⵉ')}<Icon name="arrow" size={17}/></button></div></form><aside className="side-note"><span className="icon-box"><Icon name="shield"/></span><h3>{t('خصوصية ملفك','Confidentialité','ⵜⵓⴼⴼⵔⴰ')}</h3><p>{t('استخدم بيانات وهمية فقط. تبقى المدخلات في هذه الصفحة طوال الجلسة الحالية.','Utilisez uniquement des données fictives. Les saisies restent dans cette page pendant la session.','ⵙⵙⵎⵔⵙ ⵉⵙⴼⴽⴰ ⵏ ⵓⵔⵎⴰⵙ.')}</p></aside></div></>
  }

  function tracking() {
    const active = tracked
    const timeline = [
      [demoStatus,t('يتحقق فريق المتابعة من موضوع الشكاية والجهة المعنية.','L’équipe vérifie le sujet de la plainte et identifie l’interlocuteur compétent.','ⵜⴹⴼⴰⵕ ⵜⵔⴰⴱⴱⵓⵜ ⴰⵛⴽⵉ.'),'18.12.2026'],
      [t('ملف مفتوح','Dossier ouvert','ⵉⵔⵥⵎ ⵓⴷⵓⵙⵉ'),t('تم تسجيل الشكاية وإصدار رقم للتتبع.','La plainte a été enregistrée et un numéro a été attribué.','ⵉⵜⵜⵡⴰⵔⴰ ⵓⵛⴽⵉ.'),'16.12.2026'],
    ]
    return <>{head(pages[2],t('اطّلع على حالة الشكاية وآخر مستجداتها.','Consultez le statut de votre plainte et les dernières mises à jour.','ⵥⵕ ⴰⴷⴷⴰⴷ ⴷ ⵉⵎⴰⵢⵏⵓⵜⵏ ⵏ ⵓⴷⵓⵙⵉ.'),t('فضاء الطالب','Espace étudiant','ⴰⵎⴽⴰⵏ ⵏ ⵓⵏⵍⵎⴰⴷ'))}{active?<div className="layout"><section className="panel"><div className="spread"><h2 className="mono" dir="ltr">{active}</h2><span className="badge">{active===sampleNumber?demoStatus:timeline[1][0]}</span></div><h3>{active===sampleNumber?t('تأخر إعلان نتائج الامتحان','Retard de publication des résultats','ⴰⵙⵡⵓⵔⵔⵓ ⵏ ⵉⴳⵎⴰⴹ ⵏ ⵉⵔⵉⵎⵏ'):form.title}</h3><ol className="timeline">{(active===sampleNumber?timeline:[timeline[1]]).map(([title,detail,date],index)=><li key={title}><div className="timeline-marker"><Icon name={index===0?'track':'check'} size={18}/></div><div><time className="mono">{active===sampleNumber?date:new Date().toLocaleDateString()}</time><h3>{title}</h3><p>{detail}</p></div></li>)}</ol><button className="button secondary" onClick={()=>{query.delete('demo'); go('track');setTracked('');setTrackNumber('');setTrackCode('');const url=new URL(location.href);url.searchParams.delete('demo');history.replaceState(null,'',url)}}>{t('إغلاق الملف المعروض','Quitter le dossier','ⴼⴼⵖ ⵙⴳ ⵓⴷⵓⵙⵉ')}</button></section><aside className="side-note"><span className="icon-box"><Icon name="message"/></span><h3>{t('رسائل المتابعة','Messages de suivi','ⵜⵉⵔⵔⴰⵜⵉⵏ ⵏ ⵓⴹⴼⴰⵕ')}</h3><p>{t('ستظهر هنا رسائل فريق المتابعة.','Les messages de l’équipe apparaîtront ici.','ⴷⴰ ⵖⴰ ⴷ ⴱⴰⵏⵏⵜ ⵜⵉⵔⵔⴰⵜⵉⵏ.')}</p></aside></div>:<div className="layout"><form className="panel form-panel" onSubmit={event=>{event.preventDefault();const number=trackNumber.trim().toUpperCase();if((number===sampleNumber&&trackCode===sampleCode)||(receipt&&number===receipt&&trackCode===form.code)){setTracked(number);setError('')}else setError(t('تحقق من رقم التتبع والرمز السري.','Vérifiez le numéro de suivi et le code secret.','ⵙⵙⵉⴷⴷ ⵓⵟⵟⵓⵏ ⴷ ⵜⴰⵙⴰⵔⵓⵜ.'))}}><h2>{t('فتح ملف','Ouvrir un dossier','ⴰⵔⵥⵥⵓⵎ ⵏ ⵓⴷⵓⵙⵉ')}</h2>{label(numberLabel,<input className="mono" dir="ltr" required placeholder="XXXX-XXXX" value={trackNumber} onChange={e=>setTrackNumber(e.target.value)}/>)}{label(codeLabel,<input dir="ltr" required type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={trackCode} onChange={e=>setTrackCode(e.target.value)}/>)}{error&&<p className="error" role="alert">{error}</p>}<button className="button primary">{t('فتح الملف','Ouvrir le dossier','ⵔⵥⵎ ⵓⴷⵓⵙⵉ')}<Icon name="arrow" size={17}/></button></form><aside className="side-note"><span className="icon-box"><Icon name="track"/></span><h3>{t('جرّب ملفاً نموذجياً','Essayez le dossier de démonstration','ⵔⵎ ⴰⴷⵓⵙⵉ ⵏ ⵓⵔⵎⴰⵙ')}</h3><p className="mono" dir="ltr">{sampleNumber} / {sampleCode}</p><button className="button secondary" onClick={()=>{setTrackNumber(sampleNumber);setTrackCode(sampleCode);setError('')}}>{t('استخدام بيانات المثال','Utiliser cet exemple','ⵙⵙⵎⵔⵙ ⴰⵎⴷⵢⴰ')}</button></aside></div>}</>
  }
  function guide() {
    const articles = [
      [t('مراجعة نتائج الامتحان','Demander une vérification de note','ⴰⵙⵙⵉⵔⵎ ⵏ ⵉⴳⵎⴰⴹ'),t('تأكد من إعلان المؤسسة المتعلق بمراجعة النتائج. جهّز اسم المادة والدورة والنتيجة المعنية. أودع طلباً لدى المصلحة التي حددتها المؤسسة واحتفظ بإثبات الإيداع.','Vérifiez l’avis de votre établissement sur la vérification des résultats. Préparez le nom du module, la session et la note concernée. Adressez votre demande au service indiqué et conservez le récépissé.','ⵥⵕ ⴰⵙⵙⵉⵡⴹ ⵏ ⵜⵎⵙⵏⵉⵜ. ⵃⴹⵓ ⵉⴳⵎⴰⴹ ⴷ ⵓⵙⵏⵜⵍ ⵏ ⵉⵔⵉⵎⵏ.')],
      [t('متابعة طلب المنحة','Suivre une demande de bourse','ⴰⴹⴼⴰⵕ ⵏ ⵜⵉⵍⵍⵉ'),t('راجع وضعية طلبك لدى المصلحة المختصة. احتفظ برقم الطلب والوثائق المرفقة، واسأل عن البيانات الناقصة وطريقة استكمالها.','Consultez le statut auprès du service compétent. Gardez le numéro de demande et les pièces transmises. Demandez quelles pièces manquent et comment les fournir.','ⵥⵕ ⴰⴷⴷⴰⴷ ⵏ ⵓⵙⵓⵜⵔ. ⵃⴹⵓ ⵓⵟⵟⵓⵏ ⵏⵏⵙ.')],
      [t('طلب السكن الجامعي','Demander un logement universitaire','ⴰⵙⵓⵜⵔ ⵏ ⵜⵓⵣⴷⵓⵖⵜ'),t('راجع الإعلان الخاص بالسكن والوثائق المطلوبة. إذا واجهت مشكلة، تواصل مع مصلحة السكن واحتفظ بنسخة من الطلب والمراسلات.','Consultez l’appel à candidatures et la liste des pièces. En cas de difficulté, contactez le service du logement et gardez une copie de votre demande et des échanges.','ⵥⵕ ⴰⵙⵙⵉⵡⴹ ⵏ ⵜⵓⵣⴷⵓⵖⵜ. ⵃⴹⵓ ⵜⴰⵏⵖⵍⵜ ⵏ ⵓⵙⵓⵜⵔ.')],
      [t('تصحيح وضعية التسجيل','Régulariser une inscription','ⴰⵙⴳⴳⵎ ⵏ ⵓⵣⵎⵎⴻⵎ'),t('اجمع رقم التسجيل وأي رسالة خطأ. تواصل مع مصلحة شؤون الطلبة لتحديد سبب المشكلة والوثائق المطلوبة لمعالجتها.','Rassemblez votre numéro d’inscription et les messages d’erreur. Contactez le service de la scolarité pour identifier la cause du problème et les pièces à fournir.','ⵃⴹⵓ ⵓⵟⵟⵓⵏ ⵏ ⵓⵣⵎⵎⴻⵎ. ⵎⵢⴰⵡⴰⴹ ⴷ ⵜⵏⴰⴼⵓⵜ ⵏ ⵉⵏⵍⵎⴰⴷⵏ.')],
    ]
    return <>{head(pages[3],t('خطوات عامة للاستعداد قبل التواصل مع المؤسسة المعنية.','Des démarches générales pour préparer votre échange avec l’établissement.','ⵜⵉⵙⵓⵔⵉⵏ ⵉ ⵓⵎⵢⴰⵡⴰⴹ ⴷ ⵜⵎⵙⵏⵉⵜ.'),t('المساطر الجامعية','Démarches universitaires','ⵜⵉⵙⵓⵔⵉⵏ ⵏ ⵜⵙⴷⴰⵡⵉⵜ'))}<div className="guide-layout"><div className="panel guide-list">{articles.map(([title],index)=><button key={title} aria-pressed={guideIndex===index} onClick={()=>setGuideIndex(index)}><Icon name={categories[index].icon}/>{title}<Icon name="arrow" size={16}/></button>)}</div><article className="panel guide-article"><span className="icon-box"><Icon name="guide"/></span><h2>{articles[guideIndex][0]}</h2><p>{articles[guideIndex][1]}</p><p className="callout">{t('تحقق من المسطرة والآجال لدى مؤسستك.','Vérifiez la procédure et les délais auprès de votre établissement.','ⵙⵙⵉⴷⴷ ⵜⵉⵙⵓⵔⵉⵏ ⵏ ⵜⵎⵙⵏⵉⵜ.')}</p>{action(pages[1],'file','secondary')}</article></div></>
  }
  function desk() {
    const cases = [
      [sampleNumber,t('تأخر إعلان نتائج الامتحان','Retard de publication des résultats','ⴰⵙⵡⵓⵔⵔⵓ ⵏ ⵉⴳⵎⴰⴹ'),categoryLabel(0),demoStatus],
      ['Q8UY-H73P',t('طلب شهادة التسجيل','Demande de certificat de scolarité','ⴰⵙⵓⵜⵔ ⵏ ⵜⴰⵙⵎⴰⵏⵜ'),categoryLabel(1),t('ملف مفتوح','Dossier ouvert','ⵉⵔⵥⵎ ⵓⴷⵓⵙⵉ')],
      ['A4RQ-Y7K3',t('تتبّع ملف المنحة','Suivi d’un dossier de bourse','ⴰⴹⴼⴰⵕ ⵏ ⵜⵉⵍⵍⵉ'),categoryLabel(2),t('لدى الفرع','Transmis à la section','ⵖⵓⵔ ⵜⵙⴳⴰ')],
    ]
    return <>{head(pages[4],t('عرض تجريبي لمسار المراجعة والإحالة داخل المنظمة.','Démonstration du circuit d’examen et d’orientation au sein de l’organisation.','ⵜⴰⵎⴷⵢⴰⵣⵜ ⵏ ⵓⵙⵙⵉⵔⵎ ⴷ ⵓⴹⴼⴰⵕ.'),demo)}<div className="stats">{[[3,t('ملفات في العرض','Dossiers présentés','ⵉⴷⵓⵙⵉⵜⵏ')],[1,demoStatus],[1,t('لدى الفرع','Transmis à la section','ⵖⵓⵔ ⵜⵙⴳⴰ')]].map(([value,title])=><div className="panel" key={title}><span>{title}</span><strong className="mono">0{value}</strong></div>)}</div><div className="layout desk-layout"><section className="panel desk-table"><h2>{t('قائمة الملفات','Liste des dossiers','ⵜⴰⵍⴳⴰⵎⵜ ⵏ ⵉⴷⵓⵙⵉⵜⵏ')}</h2>{cases.map(([number,title,category,status],index)=><button className={'desk-row '+(deskIndex===index?'selected':'')} key={number} onClick={()=>setDeskIndex(index)} aria-pressed={deskIndex===index}><span className="icon-box"><Icon name="file" size={17}/></span><span><strong>{title}</strong><small><bdi className="mono">{number}</bdi> · {category}</small></span><span className="badge">{status}</span></button>)}</section><aside className="side-note"><span className="icon-box"><Icon name="desk"/></span><h3>{cases[deskIndex][1]}</h3><p className="mono" dir="ltr">{cases[deskIndex][0]}</p><p>{cases[deskIndex][2]} · {cases[deskIndex][3]}</p></aside></div></>
  }

  const brandName = t('تواصل','Tawassol','ⴰⵎⵢⴰⵡⴰⴹ')
  function siteLink(next: View, label = pages[views.indexOf(next)], className?: string) {
    return <a
      className={className}
      href={'?view='+next+'&lang='+lang}
      aria-current={view===next?'page':undefined}
      onClick={event=>{
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        go(next)
      }}
    >{label}</a>
  }

  return <div className="site-shell">
    <header className="masthead" onKeyDown={event=>{
      if (event.key === 'Escape' && menu) {
        setMenu(false)
        event.currentTarget.querySelector<HTMLButtonElement>('.mobile-menu')?.focus()
      }
    }}>
      <div className="masthead-inner">
        <a className="brand" href={'?view=home&lang='+lang} onClick={event=>{
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          go('home')
        }}>
          <span className="brand-icon"><Icon name="message" size={25}/></span>
          <span><b>{brandName}</b><small>{org}</small></span>
        </a>
        <nav id="platform-navigation" className={'site-nav'+(menu?' expanded':'')} aria-label={t('التنقل الرئيسي','Navigation principale','ⴰⵏⵉⵍⵉ')}>
          {siteLink('home')}
          {siteLink('track')}
          {siteLink('guide')}
          {siteLink('file',pages[1],'button primary nav-cta')}
        </nav>
        <div className="preferences"><div className="swatches" role="group" aria-label={t('الألوان','Palette','ⵉⵏⵉⵜⵏ')}>{(['forest','indigo','clay'] as const).map((item,index)=><button key={item} className={'swatch '+item} aria-pressed={palette===item} aria-label={[t('أخضر','Vert','ⴰⵣⴳⵣⴰⵡ'),t('نيلي','Indigo','ⴰⵏⵉⵍⵉ'),t('طيني','Argile','ⴰⴽⴰⵍ')][index]} onClick={()=>setPalette(item)}/>)}</div><label className="language"><Icon name="globe" size={17}/><select aria-label={t('اللغة','Langue','ⵜⵓⵜⵍⴰⵢⵜ')} value={lang} onChange={event=>{setLang(event.target.value as Lang);setError('')}}><option value="ar">العربية</option><option value="fr">Français</option><option value="zgh">ⵜⴰⵎⴰⵣⵉⵖⵜ</option></select></label>
          <button type="button" className="mobile-menu" onClick={()=>setMenu(!menu)} aria-controls="platform-navigation" aria-expanded={menu} aria-label={t('القائمة','Menu','ⴰⵎⵍⴰⵏ')}><Icon name="menu"/></button>
        </div>
      </div>
    </header>
    <main className={'content view-'+view}>
      {lang==='zgh'&&<p lang="fr" className="locale-note">Version amazighe provisoire, en attente de relecture linguistique.</p>}
      {view==='home'?home():view==='file'?filing():view==='track'?tracking():view==='guide'?guide():desk()}
    </main>
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand"><span className="brand-icon"><Icon name="message" size={22}/></span><div><strong>{brandName}</strong><small>{org}</small></div></div>
        <div className="footer-copy"><p>{disclaimer}</p><strong>{demo}</strong></div>
        <nav aria-label={t('روابط التذييل','Liens de pied de page','ⵉⵙⵖⵡⴰⵏ')}>
          {siteLink('guide',t('المساطر الجامعية','Démarches universitaires','ⵜⵉⵙⵓⵔⵉⵏ ⵏ ⵜⵙⴷⴰⵡⵉⵜ'))}
          {siteLink('desk',t('عرض مكتب المتابعة','Démo du bureau de suivi','ⴰⵔⵎⴰⵙ ⵏ ⵓⵎⴽⴰⵏ ⵏ ⵓⴹⴼⴰⵕ'))}
        </nav>
      </div>
    </footer>
  </div>
}
