const fs = require('node:fs');
const path = require('node:path');
const runtime = '/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(path.join(runtime, 'playwright')); }
const base = process.env.PROTOTYPE_URL || 'http://127.0.0.1:5173';
const browserPath = process.env.CHROMIUM_PATH || '/Users/mac/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const screens = [
  ['01-home-ar', 'home', 'ar'], ['02-home-fr', 'home', 'fr'],
  ['03-home-zgh', 'home', 'zgh'], ['04-filing-ar', 'file', 'ar'],
  ['05-tracking-ar', 'track', 'ar'], ['06-team-fr', 'desk', 'fr'],
  ['07-guide-fr', 'guide', 'fr'],
];
(async () => {
  fs.mkdirSync('tmp/pdfs', {recursive:true});
  fs.mkdirSync('output/previews', {recursive:true});
  const browser = await playwright.chromium.launch({headless:true, executablePath:browserPath});
  const page = await browser.newPage({viewport:{width:1440,height:1100}, deviceScaleFactor:1});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  for (const [name, view, lang] of screens) {
    await page.goto(`${base}/?view=${view}&lang=${lang}&demo=1`, {waitUntil:'networkidle'});
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({media:'screen'});
    const height = await page.evaluate(() => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight));
    await page.screenshot({path:`output/previews/${name}.png`,fullPage:true});
    await page.pdf({path:`tmp/pdfs/${name}.pdf`,width:'1440px',height:`${height}px`,printBackground:true,margin:{top:0,bottom:0,left:0,right:0}});
    console.log(`${name}: 1440 × ${height}`);
  }
  await page.setViewportSize({width:390,height:844});
  for (const lang of ['ar','fr','zgh']) {
    await page.goto(`${base}/?view=home&lang=${lang}`,{waitUntil:'networkidle'});
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (overflow) errors.push(`Mobile horizontal overflow: ${lang}`);
    await page.screenshot({path:`output/previews/mobile-${lang}.png`,fullPage:true});
  }
  await page.setViewportSize({width:1440,height:1120});
  const phones = ['ar','fr','zgh'].map((lang,index) => {
    const png = fs.readFileSync(`output/previews/mobile-${lang}.png`).toString('base64');
    return `<section><h2>${['Arabic / RTL','French / LTR','Amazigh / Draft'][index]}</h2><div class="phone"><img src="data:image/png;base64,${png}"></div></section>`;
  }).join('');
  await page.setContent(`<html><head><style>*{box-sizing:border-box}body{margin:0;padding:52px 64px;background:#f8f6ef;color:#143d2d;font-family:Arial,sans-serif}header{display:flex;justify-content:space-between;align-items:center}h1{font-size:38px;margin:12px 0}p{color:#5b6d60;margin:8px 0}main{display:flex;gap:36px;justify-content:space-between;margin-top:28px}section{width:390px}h2{font-size:17px;font-weight:400}.phone{height:844px;overflow:hidden;border:1px solid #d5ddd5;border-radius:24px;box-shadow:0 8px 28px #143d2d0c;background:#fff}img{width:100%;display:block}</style></head><body><header><div><p>TAWASSOL / RESPONSIVE DESIGN</p><h1>Every language. Every screen.</h1></div><p>390px mobile previews</p></header><main>${phones}</main></body></html>`,{waitUntil:'load'});
  await page.pdf({path:'tmp/pdfs/08-mobile.pdf',width:'1440px',height:'1120px',printBackground:true,margin:{top:0,bottom:0,left:0,right:0}});
  await browser.close();
  fs.writeFileSync('output/previews/render-checks.json',JSON.stringify({screens:screens.length,mobileWidths:[390],errors},null,2));
  if (errors.length) throw Error(errors.join('\n'));
})().catch(e=>{console.error(e);process.exit(1)});
