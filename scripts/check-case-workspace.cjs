const assert = require('node:assert/strict');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require('/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:8081';
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname));
assert(process.env.E2E_STAFF_PASSWORD, 'Set E2E_STAFF_PASSWORD');
const suffix = randomUUID().slice(0, 8);
const ready = page => page.locator('.staff-workspace:not([disabled])').waitFor();
async function api(path, body, token, expected = 200) {
  const response = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) });
  assert.equal(response.status, expected, path + ': ' + response.status);
  return response.status === 204 ? undefined : response.json();
}
async function save(page, name, method, path) {
  const [response] = await Promise.all([
    page.waitForResponse(r => r.request().method() === method && new URL(r.url()).pathname === path),
    page.getByTestId(name).locator('button[type=submit],button:not([type])').last().click(),
  ]);
  assert(response.ok(), path + ': ' + response.status());
  await ready(page);
}
async function search(page, action, predicate) {
  const [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/staff/complaints/search' && predicate(r.request().postDataJSON())), action(),
  ]);
  assert(response.ok());
  return response.json();
}
async function run() {
  const local = '/Users/mac/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell';
  const executablePath = process.env.CHROMIUM_PATH || local;
  const browser = await chromium.launch({ headless: true, ...(fs.existsSync(executablePath) ? { executablePath } : {}) });
  const errors = [];
  fs.mkdirSync('tmp/e2e', { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/?view=desk&lang=ar');
    const form = page.getByTestId('login');
    await form.locator('[name=username]').fill(process.env.E2E_STAFF_USERNAME || 'demo.platform');
    await form.locator('[name=password]').fill(process.env.E2E_STAFF_PASSWORD);
    const [login] = await Promise.all([page.waitForResponse(r => new URL(r.url()).pathname === '/api/staff/sessions'), form.getByRole('button').click()]);
    const staff = await login.json();
    const institution = (await api('/api/institutions'))[0];
    assert(institution, 'Provision an institution before running the test');
    const title = 'شكاية تجريبية ' + suffix;
    const receipt = await api('/api/student/complaints', { category: 'Academic', institutionId: institution.id, title,
      description: 'بيانات تجريبية للتحقق من سهولة البحث وتتبع ملف الشكاية.', secretCode: '482971', confirmSecretCode: '482971' }, undefined, 201);
    await page.getByTestId('nav-cases').click();
    const input = page.getByRole('searchbox', { name: 'البحث عن شكاية' });
    await input.waitFor();
    let result = await search(page, () => input.fill(title), body => body.q === title && body.bucket === 'all');
    assert.equal(result.total, 1);
    const id = result.items[0].id;
    assert.equal(result.items[0].trackingNumber, receipt.trackingNumber);
    result = await search(page, () => page.getByTestId('case-bucket-closed').click(), body => body.bucket === 'closed');
    assert.equal(result.total, 0);
    await search(page, () => page.getByTestId('case-bucket-all').click(), body => body.bucket === 'all');
    result = await search(page, () => page.getByLabel('تصنيف الشكاية', { exact: true }).selectOption('Infrastructure'), body => body.category === 'Infrastructure');
    assert.equal(result.total, 0);
    await search(page, () => page.getByLabel('تصنيف الشكاية', { exact: true }).selectOption('Academic'), body => body.category === 'Academic');
    await search(page, () => page.locator('.case-search-tools select').last().selectOption(institution.id), body => body.institutionId === institution.id);
    await page.locator('.case-record').waitFor();
    await page.screenshot({ path: 'tmp/e2e/cases-simple-desktop-ar.png', fullPage: true });
    await page.locator('.case-record').click();
    await page.locator('#case-tab-summary').waitFor();
    assert.equal(await page.getByRole('tab').count(), 5);
    assert.equal(await page.getByTestId('messages').count(), 0);
    await page.screenshot({ path: 'tmp/e2e/case-summary-desktop-ar.png', fullPage: true });
    await page.locator('#case-tab-followup').click();
    await page.getByTestId('qualification').locator('[name=legalAnswer]').fill('جواب تجريبي أولي للاختبار.');
    await save(page, 'qualification', 'PUT', '/api/staff/complaints/' + id + '/qualification');
    const status = page.getByTestId('status');
    await status.locator('[name=status]').selectOption('Info');
    await status.locator('[name=message]').fill('يرجى استكمال معلومة تجريبية.');
    await save(page, 'status', 'POST', '/api/staff/complaints/' + id + '/status');
    await page.locator('#case-tab-messages').click();
    const messages = page.getByTestId('messages');
    const internal = 'ملاحظة داخلية تجريبية ' + suffix;
    const publicReply = 'رسالة للطالب ' + suffix;
    await page.getByTestId('message-mode-internal').click();
    await messages.locator('[name=body]').fill(internal);
    await save(page, 'messages', 'POST', '/api/staff/complaints/' + id + '/messages');
    assert(await page.getByText(internal, { exact: true }).isVisible());
    await page.getByTestId('message-mode-public').click();
    assert.equal(await page.getByText(internal, { exact: true }).count(), 0);
    await messages.locator('[name=body]').fill(publicReply);
    await save(page, 'messages', 'POST', '/api/staff/complaints/' + id + '/messages');
    assert(await page.getByText(publicReply, { exact: true }).isVisible());
    const student = await api('/api/student/sessions', { trackingNumber: receipt.trackingNumber, secretCode: '482971' });
    const view = await api('/api/student/complaint', undefined, student.token);
    assert(JSON.stringify(view).includes(publicReply));
    assert(!JSON.stringify(view).includes(internal));
    await api('/api/staff/complaints/search', {}, student.token, 401);
    await page.locator('#case-tab-history').click();
    assert(await page.locator('.case-history .timeline').isVisible());
    await page.getByRole('button', { name: 'العودة للقائمة', exact: true }).click();
    await page.locator('.case-record').waitFor();
    assert.equal(await input.inputValue(), title, 'Returning preserves search and filters');
    result = await search(page, () => page.getByTestId('case-bucket-waiting').click(), body => body.bucket === 'waiting');
    assert.equal(result.total, 1);
    await api('/api/student/messages', { body: 'إضافة المعلومة المطلوبة للاختبار.' }, student.token, 204);
    result = await search(page, () => page.getByRole('button', { name: 'تحديث', exact: true }).click(), body => body.bucket === 'waiting');
    assert.equal(result.total, 0);
    await search(page, () => page.getByTestId('case-bucket-all').click(), body => body.bucket === 'all');
    await page.locator('.case-record').waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(100);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: 'tmp/e2e/cases-simple-mobile-ar.png', fullPage: true });
    await page.locator('.case-record').click();
    await page.locator('#case-tab-summary').waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: 'tmp/e2e/case-summary-mobile-ar.png', fullPage: true });
    assert.deepEqual(errors, []);
    console.log('Complaint workspace passed: scoped search, filters, case tabs, qualification, status, private notes, public messages, history, restored filters and mobile RTL.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
