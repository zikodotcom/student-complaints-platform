import { useEffect, useState } from 'react'
import StudentPortal from './StudentPortal'
import StaffDesk from './StaffDesk'
import Guide from './Guide'
import { useSession, type Category } from './api'
import { categoryOptions } from './ui'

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
export default function App() {
  const [view, setView] = useState<View>(views.includes(startView) ? startView : 'home')
  const [lang, setLang] = useState<Lang>(['ar','fr','zgh'].includes(startLang) ? startLang : 'ar')
  const [palette, setPalette] = useState<Palette>('forest')
  const [menu, setMenu] = useState(false)
  const [initialCategory, setInitialCategory] = useState<Category>()
  const staffSession = useSession('staff')
  const staffMode = view === 'desk' && !!staffSession?.user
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
  const org = t('منظمة التجديد الطلابي','Organisation du Renouveau Étudiant','ⵜⴰⵙⵓⴷⵓⵜ ⵏ ⵓⵙⵎⴰⵢⵏⵓ ⴰⵏⵍⵎⴰⴷ')
  const disclaimer = t('مبادرة مدنية غير رسمية من منظمة التجديد الطلابي. نلتزم بالرد والمتابعة، وتبقى نتيجة الملف رهينة بالجهة المختصة. تبقى المساطر الإدارية والقضائية متاحة.','Initiative citoyenne de l’Organisation du Renouveau Étudiant, sans agrément de l’État. Nous nous engageons à répondre et à suivre votre dossier, sans garantie de résultat. Les démarches administratives et judiciaires restent accessibles.','ⵜⴰⵎⵙⴽⴰⵔⵜ ⵜⴰⵎⴰⴷⴰⵏⵜ. ⵏⵜⵜⴹⴼⴰⵕ ⵉⴷⵓⵙⵉⵜⵏ ⵏ ⵉⵏⵍⵎⴰⴷⵏ.')
  const go = (next: View) => {
    setView(next); setMenu(false)
    const url = new URL(location.href)
    url.search = new URLSearchParams({view:next,lang}).toString()
    history.pushState(null,'',url)
    window.scrollTo(0,0)
  }
  useEffect(() => {
    const onPop = () => {
      const params = new URLSearchParams(location.search)
      const next = params.get('view') as View
      const locale = params.get('lang') as Lang
      setView(views.includes(next) ? next : 'home')
      setLang(['ar','fr','zgh'].includes(locale) ? locale : 'ar')
      setMenu(false)
    }
    window.addEventListener('popstate',onPop)
    return () => window.removeEventListener('popstate',onPop)
  },[])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.dataset.palette = palette
    const url = new URL(location.href)
    url.search = new URLSearchParams({view,lang}).toString()
    history.replaceState(null,'',url)
  },[view,lang,palette])
  const action = (label: string, next: View, variant='primary') => <button type="button" className={'button '+variant+(next==='file'?' filing-cta':'')} onClick={() => go(next)}>{label}<Icon name="arrow" size={17}/></button>
  function home() {
    const steps = [
      [t('قدّم الشكاية','Déposer','ⴰⵔⵔⴰ'),t('اختر المجال وأخبرنا بما حدث.','Choisissez le sujet et décrivez la situation.','ⵙⵜⵉ ⴰⵙⴳⵔ ⵜⵙⵙⴼⵔⵓⴷ ⵜⵉⵎⵙⴰⵍ.')],
      [t('احتفظ برقم التتبع','Conserver le numéro','ⵃⴹⵓ ⵓⵟⵟⵓⵏ'),t('ستحصل على رقم ملف تستخدمه مع رمزك السري.','Utilisez votre numéro de dossier et votre code secret.','ⵙⵙⵎⵔⵙ ⵓⵟⵟⵓⵏ ⴷ ⵜⴰⵙⴰⵔⵓⵜ.')],
      [t('تابع المستجدات','Suivre les mises à jour','ⴹⴼⵕ ⵉⵎⴰⵢⵏⵓⵜⵏ'),t('اطّلع على حالة الملف ورسائل فريق المتابعة.','Consultez le statut et les messages de l’équipe.','ⵥⵕ ⴰⴷⴷⴰⴷ ⴷ ⵜⵉⵔⵔⴰⵜⵉⵏ.')],
    ]
    return <><section className="hero"><div className="hero-content"><div className="eyebrow"><span/>{t('المنصة الوطنية لشكايات الطلبة','Plateforme nationale des plaintes étudiantes','ⵜⴰⵙⵉⵍⴰ ⵜⴰⵏⴰⵎⵓⵔⵜ ⵏ ⵉⵛⴽⴰⵏ ⵏ ⵉⵏⵍⵎⴰⴷⵏ')}</div><h1>{t('صوتك مسموع.','Votre voix compte.','ⴰⵡⴰⵍ ⵏⵏⴽ ⵉⵜⵜⵓⵙⵍⵍⴰ.')}<br/><em>{t('وملفك متابَع.','Votre dossier est suivi.','ⴰⴷⵓⵙⵉ ⵏⵏⴽ ⵉⵜⵜⵓⴹⴼⴰⵕ.')}</em></h1><p>{t('فضاء لكل طالب وطالبة في المغرب لتقديم الشكايات الجامعية، ومعرفة الإجراءات المتاحة، ومتابعة الملف خطوة بخطوة.','Un espace ouvert à tous les étudiants du Maroc pour signaler un problème, connaître les démarches et suivre leur dossier.','ⴰⵎⴽⴰⵏ ⵉ ⵉⵏⵍⵎⴰⴷⵏ ⵏ ⵍⵎⵖⵔⵉⴱ ⵉ ⵓⵔⵔⴰ ⵏ ⵓⵛⴽⵉ ⴷ ⵓⴹⴼⴰⵕ ⵏ ⵓⴷⵓⵙⵉ.')}</p><div className="actions">{action(pages[1],'file')}{action(pages[2],'track','hero-secondary')}</div></div><div className="hero-visual" aria-hidden="true"><div className="visual-card"><h2>{t('مسار شكايتك','Le parcours de votre dossier')}</h2><div className="visual-steps">{steps.map(([title],index)=><div key={title}><span className="step-number">0{index+1}</span>{title}</div>)}</div></div></div></section>
      <section className="section"><div className="section-heading"><div className="eyebrow"><span/>{t('مجالات الشكايات','Sujets de plainte','ⵉⵙⴳⵔⵏ ⵏ ⵉⵛⴽⴰⵏ')}</div><h2>{t('ما موضوع شكايتك؟','Quel est le sujet de votre plainte ?','ⵎⴰ ⵉⴳⴰ ⵓⵙⴳⵔ ⵏ ⵓⵛⴽⵉ ⵏⵏⴽ?')}</h2><p>{t('اختر المجال الأقرب لوضعيتك لبدء تقديم الشكاية.','Choisissez le sujet pour commencer.','ⵙⵜⵉ ⴰⵙⴳⵔ ⵏ ⵓⵛⴽⵉ ⵏⵏⴽ.')}</p></div><div className="category-grid">{categories.map((category,index)=><button className="category-card" key={category.ar} onClick={()=>{setInitialCategory(categoryOptions[index]);go('file')}}><span className="icon-box"><Icon name={category.icon}/></span><span className="category-text"><strong>{categoryLabel(index)}</strong><small>{category.help}</small></span><span className="category-arrow"><Icon name="arrow" size={16}/></span></button>)}</div></section>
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
          <p>{t('لا يفتح رقم التتبع الملف دون الرمز السري. تختار ما توافق على مشاركته ومع من.','Le numéro de suivi seul ne suffit pas. Vous choisissez ce qui peut être partagé et avec qui.','ⵙⵙⵎⵔⵙ ⵉⵙⴼⴽⴰ ⵏ ⵓⵔⵎⴰⵙ ⴳ ⵜⵎⴷⵢⴰⵣⵜ ⴰⴷ.')}</p>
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

  return <div className={'site-shell'+(staffMode?' staff-shell':'')}>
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
        <div className="preferences"><div className="swatches" role="group" aria-label={t('الألوان','Palette','ⵉⵏⵉⵜⵏ')}>{(['forest','indigo','clay'] as const).map((item,index)=><button key={item} className={'swatch '+item} aria-pressed={palette===item} aria-label={[t('أخضر','Vert','ⴰⵣⴳⵣⴰⵡ'),t('نيلي','Indigo','ⴰⵏⵉⵍⵉ'),t('طيني','Argile','ⴰⴽⴰⵍ')][index]} onClick={()=>setPalette(item)}/>)}</div><label className="language"><Icon name="globe" size={17}/><select aria-label={t('اللغة','Langue','ⵜⵓⵜⵍⴰⵢⵜ')} value={lang} onChange={event=>{setLang(event.target.value as Lang)}}><option value="ar">العربية</option><option value="fr">Français</option><option value="zgh">ⵜⴰⵎⴰⵣⵉⵖⵜ</option></select></label>
          <button type="button" className="mobile-menu" onClick={()=>setMenu(!menu)} aria-controls="platform-navigation" aria-expanded={menu} aria-label={t('القائمة','Menu','ⴰⵎⵍⴰⵏ')}><Icon name="menu"/></button>
        </div>
      </div>
    </header>
    <main className={'content view-'+view}>
      {lang==='zgh'&&<p lang="fr" className="locale-note">Version amazighe provisoire, en attente de relecture linguistique.</p>}
      {view==='home'&&home()}
      {(view==='file'||view==='track')&&<StudentPortal view={view} lang={lang} initialCategory={initialCategory} onTrack={()=>go('track')}/>}
      {view==='guide'&&<Guide lang={lang} onFile={()=>go('file')}/>}
      {view==='desk'&&<StaffDesk lang={lang} onLanguageChange={setLang} onPublic={()=>go('home')}/>}
    </main>
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand"><span className="brand-icon"><Icon name="message" size={22}/></span><div><strong>{brandName}</strong><small>{org}</small></div></div>
        <div className="footer-copy"><p>{disclaimer}</p></div>
        <nav aria-label={t('روابط التذييل','Liens de pied de page','ⵉⵙⵖⵡⴰⵏ')}>
          {siteLink('guide',t('المساطر الجامعية','Démarches universitaires','ⵜⵉⵙⵓⵔⵉⵏ ⵏ ⵜⵙⴷⴰⵡⵉⵜ'))}
          {siteLink('desk',t('دخول فريق المتابعة','Connexion de l’équipe','ⴰⵔⵎⴰⵙ ⵏ ⵓⵎⴽⴰⵏ ⵏ ⵓⴹⴼⴰⵕ'))}
        </nav>
      </div>
    </footer>
  </div>
}
