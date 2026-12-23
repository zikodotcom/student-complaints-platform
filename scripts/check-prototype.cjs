const fs = require('node:fs');
const path = require('node:path');
let chromium;
try { ({chromium}=require('playwright')); } catch { ({chromium}=require('/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
const assert = (ok, message) => { if (!ok) throw Error(message); };
(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || '/Users/mac/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
  const page = await browser.newPage({viewport:{width:1440,height:1100}});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  const base=process.env.PROTOTYPE_URL || 'http://127.0.0.1:5173';
  await page.goto(`${base}/?lang=fr`,{waitUntil:'networkidle'});
  assert(await page.locator('.sidebar').count()===0,'Public website must not render a dashboard sidebar');
  await page.locator('.language select').selectOption('ar');
  assert(await page.locator('html').getAttribute('dir')==='rtl','Arabic must use RTL');
  await page.locator('.language select').selectOption('fr');
  assert(await page.locator('html').getAttribute('dir')==='ltr','French must use LTR');
  await page.getByRole('button',{name:'Argile',exact:true}).click();
  assert(await page.locator('html').getAttribute('data-palette')==='clay','Palette switch failed');
  await page.getByRole('button',{name:'Vert',exact:true}).click();
  await page.getByRole('link',{name:'Déposer une plainte',exact:true}).click();
  await page.getByRole('button',{name:'Pédagogie',exact:true}).click();
  await page.locator('.field').filter({has:page.locator('span').getByText('Université',{exact:true})}).locator('select').selectOption({index:1});
  await page.getByLabel('Établissement',{exact:true}).fill('Faculté fictive de démonstration');
  await page.getByRole('button',{name:'Étape suivante',exact:true}).click();
  await page.getByLabel('Titre court',{exact:true}).fill('Exemple fictif : vérification de note');
  await page.getByLabel('Que s’est-il passé ?',{exact:true}).fill('Données fictives : une note ne correspond pas au relevé de démonstration.');
  const capture=async name=>{
    await page.evaluate(()=>document.fonts.ready);
    const height=await page.evaluate(()=>Math.max(document.body.scrollHeight,document.documentElement.scrollHeight));
    await page.screenshot({path:`output/previews/${name}.png`,fullPage:true});
    await page.pdf({path:`tmp/pdfs/${name}.pdf`,width:'1440px',height:`${height}px`,printBackground:true,margin:{top:0,bottom:0,left:0,right:0}});
  };
  await capture('04b-filing-details-fr');
  await page.getByRole('button',{name:'Étape suivante',exact:true}).click();
  await capture('04c-filing-contact-fr');
  await page.getByLabel('Code secret',{exact:true}).fill('111111');
  await page.getByLabel('Confirmez le code secret',{exact:true}).fill('111111');
  await page.getByRole('button',{name:'Envoyer la plainte',exact:true}).click();
  assert(await page.getByRole('alert').count()===1,'Weak code was accepted');
  await page.getByLabel('Code secret',{exact:true}).fill('947286');
  await page.getByLabel('Confirmez le code secret',{exact:true}).fill('947286');
  await page.getByRole('button',{name:'Envoyer la plainte',exact:true}).click();
  const number=(await page.locator('.receipt-number').innerText()).trim();
  assert(/^[ABCDEFGHJKMNPQRTUVWXY2346789]{4}-[ABCDEFGHJKMNPQRTUVWXY2346789]{4}$/.test(number),'Receipt format invalid');
  await capture('04d-receipt-fr');
  await page.getByRole('button',{name:'Suivre mon dossier',exact:true}).click();
  await page.getByLabel('Code secret',{exact:true}).fill('947285');
  await page.getByRole('button',{name:'Ouvrir le dossier',exact:true}).click();
  assert(await page.getByRole('alert').count()===1,'Incorrect code was accepted');
  await page.getByLabel('Code secret',{exact:true}).fill('947286');
  await page.getByRole('button',{name:'Ouvrir le dossier',exact:true}).click();
  assert((await page.locator('.timeline').innerText()).includes('Dossier ouvert'),'New receipt could not be tracked');
  for(const lang of ['ar','fr','zgh']) for(const view of ['home','file','track','guide','desk']){
    await page.setViewportSize({width:390,height:844});
    await page.goto(`${base}/?view=${view}&lang=${lang}&demo=1`,{waitUntil:'networkidle'});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Overflow in ${lang}/${view}`);
  }
  for (const width of [768,1024,1440]) for (const lang of ['ar','fr','zgh']) {
    await page.setViewportSize({width,height:1000});
    await page.goto(`${base}/?view=home&lang=${lang}`,{waitUntil:'networkidle'});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Home overflow at ${width}px in ${lang}`);
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto(`${base}/?view=home&lang=fr`,{waitUntil:'networkidle'});
  const menu = page.locator('header button[aria-expanded]');
  await menu.click();
  assert(await menu.getAttribute('aria-expanded')==='true','Mobile menu did not open');
  await page.keyboard.press('Escape');
  assert(await menu.getAttribute('aria-expanded')==='false','Escape did not close mobile menu');
  await menu.click();
  await page.locator('header').getByRole('link',{name:'Suivre mon dossier',exact:true}).click();
  assert(await menu.getAttribute('aria-expanded')==='false','Navigation did not close mobile menu');
  assert(new URL(page.url()).searchParams.get('view')==='track','Mobile tracking link failed');
  assert(errors.length===0,errors.join('\n'));
  fs.writeFileSync('output/previews/interaction-checks.json',JSON.stringify({passed:['Website layout without dashboard sidebar','Arabic RTL / French LTR','Palette selection','Three-step filing','Weak code rejection','Receipt format','Incorrect code rejection','Receipt tracking','15 mobile route/language combinations','Tablet and desktop home in three languages','Mobile menu, Escape and navigation'],errors},null,2));
  console.log('Interaction checks passed; website layouts and mobile navigation verified.');
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
