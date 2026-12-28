// Live browser regression. Run only against an isolated, disposable local database.
// Requires E2E_STAFF_USERNAME and E2E_STAFF_PASSWORD for a Platform account.
// Credential requests share the API's one-minute limiter. Allow a minute between runs.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
let chromium;
try { ({chromium} = require('playwright')); }
catch { ({chromium} = require('/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }

const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';
const api = process.env.E2E_API_URL || 'http://127.0.0.1:5189';
const username = process.env.E2E_STAFF_USERNAME;
const password = process.env.E2E_STAFF_PASSWORD;
for (const url of [base, api]) {
  const parsed = new URL(url);
  assert(['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname), 'Use isolated loopback services');
  assert(!parsed.username && !parsed.password && !parsed.search, 'Use a plain service URL');
}
assert(username && password, 'Set E2E_STAFF_USERNAME and E2E_STAFF_PASSWORD');
const code = '947286';
const suffix = randomUUID().slice(0, 8);
const title = `Synthetic grade appeal ${suffix}`;
const publicReply = `Public reply ${suffix}`;
const internalNote = `Private staff note ${suffix}`;
const guideTitle = `Synthetic guide ${suffix}`;
const secrets = [password, code];

async function call(method, path, {token, body, expected = 200} = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(api + path, {method, headers, body: body === undefined ? undefined : JSON.stringify(body)});
  assert.equal(response.status, expected, `${method} ${path} returned ${response.status}, expected ${expected}`);
  return response.status === 204 ? undefined : response.json();
}

async function setup() {
  await call('GET', '/health/ready');
  const session = await call('POST', '/api/staff/sessions', {body: {username, password}});
  assert.equal(session.user.role, 'Platform');
  secrets.push(session.token);
  const token = session.token;
  await call('GET', '/api/student/complaint', {token, expected:401});
  const branch = await call('POST', '/api/staff/branches', {token, body: {name: `Synthetic branch ${suffix}`}, expected: 201});
  const otherBranch = await call('POST', '/api/staff/branches', {token, body: {name: `Other synthetic branch ${suffix}`}, expected: 201});
  const institution = await call('POST', '/api/staff/institutions', {token, body: {
    name: `Synthetic institution ${suffix}`, university: `Synthetic university ${suffix}`, branchId: branch.id
  }, expected: 201});
  const officers = [];
  for (const [index, branchId] of [branch.id, branch.id, otherBranch.id].entries()) {
    const officer = {username: `e2e.${suffix}.${index}`, password: randomUUID() + 'Aa1!'};
    secrets.push(officer.password);
    const created = await call('POST', '/api/staff/users', {token, body: {...officer, role: 'Branch', branchId}, expected: 201});
    officers.push({...officer, id: created.id});
  }
  const articleId = randomUUID();
  await call('PUT', `/api/staff/guide/${articleId}`, {token, body: {
    language: 'fr', title: guideTitle, body: 'Synthetic published guide content.', published: true
  }});
  return {token, branch, institution, officers};
}

async function checkPrivateBrowserState(page) {
  const state = await page.evaluate(() => ({url: location.href, local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage)}));
  for (const secret of secrets) {
    assert(!state.url.includes(secret) && !state.local.includes(secret) && !state.session.includes(secret), 'Credential persisted in URL or browser storage');
  }
}

const visible = async locator => locator.waitFor({state: 'visible', timeout: 12000});
const submit = async form => form.locator('button[type="submit"], button:not([type])').last().click();
const field = (form, name) => form.locator(`[name="${name}"]`);
const goto = (page, view, extra = '') => page.goto(`${base}/?view=${view}&lang=fr${extra}`, {waitUntil: 'networkidle'});
const browserErrors = [];
function monitor(page) {
  page.on('pageerror', e => browserErrors.push(e.message));
  page.on('request', request => {
    const url = request.url();
    for (const secret of secrets) {
      if (url.includes(secret)) browserErrors.push('A credential appeared in a request URL');
    }
  });
  page.on('response', async response => {
    if (response.ok() && /\/api\/(student|staff)\/sessions$/.test(response.url())) {
      try { const result = await response.json(); if (result.token) secrets.push(result.token); }
      catch { browserErrors.push('Could not inspect session response'); }
    }
  });
}

async function clickResponse(page, form, method, path, expected = 200) {
  const pending = page.waitForResponse(r => r.request().method() === method && new URL(r.url()).pathname === path);
  await submit(form);
  const response = await pending;
  assert.equal(response.status(), expected, `${method} ${path} returned ${response.status()}`);
  return response;
}

async function loginStudent(page, number, secret) {
  const form = page.locator('form').filter({has: page.locator('[name="trackingNumber"]')});
  await visible(form);
  await field(form, 'trackingNumber').fill(number);
  await field(form, 'code').fill(secret);
  return form;
}

async function run() {
  const {token, institution, officers} = await setup();
  require('node:fs').mkdirSync('tmp/e2e', {recursive:true});
  const executablePath = process.env.CHROMIUM_PATH || '/Users/mac/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell';
  const browser = await chromium.launch({headless: true, ...(require('node:fs').existsSync(executablePath) ? {executablePath} : {})});
  try {
    const staffContext = await browser.newContext();
    const staffPage = await staffContext.newPage();
    monitor(staffPage);
    await goto(staffPage, 'desk', '&demo=1');
    const login = staffPage.getByTestId('login');
    await visible(login);
    await field(login, 'username').fill(username);
    await field(login, 'password').fill('Incorrect-password-123!');
    await clickResponse(staffPage, login, 'POST', '/api/staff/sessions', 401);
    await visible(staffPage.getByRole('alert'));
    await field(login, 'password').fill(password);
    await clickResponse(staffPage, login, 'POST', '/api/staff/sessions');
    await checkPrivateBrowserState(staffPage);

    const filingContext = await browser.newContext();
    const filingPage = await filingContext.newPage();
    monitor(filingPage);
    let filingRequests = 0;
    filingPage.on('request', request => {
      if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/student/complaints') filingRequests++;
    });
    await goto(filingPage, 'file');
    const selectors = filingPage.locator('form select');
    await selectors.nth(0).selectOption(institution.university);
    await selectors.nth(1).selectOption(institution.id);
    await submit(filingPage.locator('form'));
    await visible(filingPage.getByRole('alert'));
    await filingPage.getByTestId('Academic').click();
    await submit(filingPage.locator('form'));
    const filing = filingPage.locator('form');
    await field(filing, 'title').fill(title);
    await field(filing, 'description').fill('Synthetic description for a live browser regression test.');
    await filing.locator('input[type="file"]').setInputFiles({name:'synthetic.pdf', mimeType:'application/pdf', buffer:Buffer.from('%PDF-1.4\nSynthetic test\n%%EOF')});
    await submit(filing);
    await field(filingPage.locator('form'), 'code').fill(code);
    await field(filingPage.locator('form'), 'confirm').fill('947285');
    await submit(filingPage.locator('form'));
    await visible(filingPage.getByRole('alert'));
    await field(filingPage.locator('form'), 'confirm').fill(code);
    const upload = filingPage.waitForResponse(r => new URL(r.url()).pathname === '/api/student/attachments' && r.request().method() === 'POST');
    await clickResponse(filingPage, filingPage.locator('form'), 'POST', '/api/student/complaints', 201);
    const uploadResponse = await upload;
    assert.equal(uploadResponse.status(), process.env.E2E_SCANNER_ENABLED === '1' ? 201 : 503, 'Unexpected scanner result');
    const receipt = filingPage.getByTestId('tracking');
    await visible(receipt);
    const number = (await receipt.innerText()).trim();
    assert.match(number, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    if (process.env.E2E_SCANNER_ENABLED !== '1') {
      const retry = filingPage.getByRole('button', {name:'Réessayer l’envoi'});
      await visible(retry);
      const retryUpload = filingPage.waitForResponse(r => new URL(r.url()).pathname === '/api/student/attachments' && r.request().method() === 'POST');
      await retry.click();
      assert.equal((await retryUpload).status(), 503);
      assert.equal((await receipt.innerText()).trim(), number, 'Retry must preserve the original receipt');
    }
    assert.equal(filingRequests, 1, 'Attachment retry must not file a duplicate complaint');
    await checkPrivateBrowserState(filingPage);
    await filingPage.screenshot({path:'tmp/e2e/receipt-desktop.png', fullPage:true});
    const list = await call('GET', '/api/staff/complaints?page=1&pageSize=100', {token});
    const complaint = list.find(c => c.trackingNumber === number);
    assert(complaint && complaint.title === title && complaint.institutionId === institution.id, 'Receipt must match persisted case');
    const initialStats = await call('GET', '/api/staff/indicators', {token});
    await staffPage.getByRole('button', {name:'Actualiser', exact:true}).click();
    await visible(staffPage.getByRole('button', {name:new RegExp(number)}));
    assert.equal((await staffPage.locator('.stats .panel strong').nth(0).innerText()).trim(), String(initialStats.complaints), 'Dashboard count must come from API');
    await staffPage.screenshot({path:'tmp/e2e/staff-desktop.png', fullPage:true});

    const trackContext = await browser.newContext();
    const trackPage = await trackContext.newPage();
    monitor(trackPage);
    await goto(trackPage, 'track', '&demo=1');
    let trackForm = await loginStudent(trackPage, number, '947285');
    await clickResponse(trackPage, trackForm, 'POST', '/api/student/sessions', 401);
    await visible(trackPage.getByRole('alert'));
    trackForm = await loginStudent(trackPage, number, code);
    await clickResponse(trackPage, trackForm, 'POST', '/api/student/sessions');
    await visible(trackPage.getByText(title, {exact:true}));
    await checkPrivateBrowserState(trackPage);
    await trackPage.reload({waitUntil:'networkidle'});
    trackForm = await loginStudent(trackPage, number, code);
    await clickResponse(trackPage, trackForm, 'POST', '/api/student/sessions');
    await visible(trackPage.getByText(title, {exact:true}));

    // Continue with real staff workflow and public/private message checks.
    await staffPage.getByRole('button', {name: new RegExp(number)}).click();
    await staffPage.locator('#case-tab-followup').click();
    const qualification = staffPage.getByTestId('qualification');
    await visible(qualification);
    await field(qualification, 'category').selectOption('Academic');
    await field(qualification, 'legalAnswer').fill(`Synthetic legal answer ${suffix}`);
    await clickResponse(staffPage, qualification, 'PUT', `/api/staff/complaints/${complaint.id}/qualification`);
    await staffPage.locator('#case-tab-summary').click();
    await visible(staffPage.getByText(`Synthetic legal answer ${suffix}`, {exact:false}).filter({hasNot:staffPage.locator('textarea')}).first());
    await staffPage.locator('#case-tab-messages').click();
    const messages = staffPage.getByTestId('messages');
    await visible(messages);
    await field(messages, 'body').fill(internalNote);
    await staffPage.getByTestId('message-mode-internal').click();
    await clickResponse(staffPage, messages, 'POST', `/api/staff/complaints/${complaint.id}/messages`, 204);
    await visible(staffPage.getByText(internalNote, {exact:true}));
    await field(messages, 'body').fill(publicReply);
    await staffPage.getByTestId('message-mode-public').click();
    await clickResponse(staffPage, messages, 'POST', `/api/staff/complaints/${complaint.id}/messages`, 204);
    await visible(staffPage.getByText(publicReply, {exact:true}));
    await staffPage.locator('#case-tab-followup').click();
    const status = staffPage.getByTestId('status');
    await visible(status);
    await field(status, 'status').selectOption('Branch');
    await field(status, 'ownerId').selectOption(officers[0].id);
    await field(status, 'deputyId').selectOption(officers[1].id);
    await clickResponse(staffPage, status, 'POST', `/api/staff/complaints/${complaint.id}/status`);
    await visible(staffPage.locator('.case-status').filter({hasText:'Transmis à la section'}).first());

    // A different branch cannot read the referred case.
    const outsider = await call('POST', '/api/staff/sessions', {body:{username:officers[2].username, password:officers[2].password}});
    secrets.push(outsider.token);
    await call('GET', `/api/staff/complaints/${complaint.id}`, {token:outsider.token, expected:404});
    const studentRead = trackPage.waitForResponse(r => new URL(r.url()).pathname === '/api/student/complaint' && r.request().method() === 'GET');
    await trackPage.getByRole('button', {name:'Actualiser', exact:true}).click();
    const studentData = await (await studentRead).json();
    assert(!JSON.stringify(studentData).includes(internalNote), 'Student API exposed an internal note');
    for (const key of ['secretCodeHash','passwordHash','phone','name','ownerId']) {
      assert(!(key in studentData), `Student API exposed ${key}`);
    }
    await visible(trackPage.getByText(publicReply, {exact:true}));
    assert(!(await trackPage.locator('body').innerText()).includes(internalNote), 'Internal notes must never reach students');

    await field(status, 'status').selectOption('Review');
    await clickResponse(staffPage, status, 'POST', `/api/staff/complaints/${complaint.id}/status`);
    await visible(staffPage.locator('.case-status').filter({hasText:'En cours d’examen'}).first());
    await field(status, 'status').selectOption('Closed');
    await field(status, 'message').fill(`Synthetic closure ${suffix}`);
    await clickResponse(staffPage, status, 'POST', `/api/staff/complaints/${complaint.id}/status`);
    await trackPage.getByRole('button', {name:'Actualiser', exact:true}).click();
    await visible(trackPage.locator('article').getByText('Dossier fermé', {exact:true}));
    const reply = trackPage.locator('form').filter({has:trackPage.locator('[name="body"]')});
    await visible(reply);
    await field(reply, 'body').fill(`Student follow-up ${suffix}`);
    await clickResponse(trackPage, reply, 'POST', '/api/student/messages', 204);
    await visible(trackPage.getByText(`Student follow-up ${suffix}`, {exact:true}));
    assert(!(await trackPage.locator('article').innerText()).includes('Dossier fermé'), 'Reply must reopen the closed case');

    const guidePage = await filingContext.newPage();
    monitor(guidePage);
    await goto(guidePage, 'guide');
    await visible(guidePage.getByText(guideTitle, {exact:true}).first());
    const indicators = await call('GET', '/api/staff/indicators', {token});
    assert(indicators.complaints > 0 && indicators.legallyAnswered > 0 && Array.isArray(indicators.byCategory), 'Indicators must reflect real cases');
    for (const view of ['home','file','track','guide','desk']) {
      await guidePage.setViewportSize({width:390,height:844});
      await guidePage.goto(`${base}/?view=${view}&lang=ar`, {waitUntil:'networkidle'});
      assert(await guidePage.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.scrollWidth <= innerWidth), `Arabic ${view} overflows`);
      await checkPrivateBrowserState(guidePage);
      if (view === 'home') await guidePage.screenshot({path:'tmp/e2e/home-mobile-ar.png', fullPage:true});
    }
    assert.deepEqual(browserErrors, [], 'Browser errors or leaked URL credentials');
    console.log('Live API/browser flow checks passed. Synthetic records remain in the disposable database.');
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
