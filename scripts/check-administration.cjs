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
const field = (form, name) => form.locator('[name="' + name + '"]');
async function open(page, tab) {
  await page.locator('#admin-tab-' + tab).click();
  await page.getByTestId('add-' + tab).click();
  await page.getByRole('dialog').waitFor();
  return page.getByTestId(tab);
}
async function save(page, form, method, path) {
  const [response] = await Promise.all([
    page.waitForResponse(r => r.request().method() === method && (typeof path === 'string' ? new URL(r.url()).pathname === path : path.test(new URL(r.url()).pathname))),
    form.locator('button[type=submit]').click(),
  ]);
  assert(response.ok(), method + ' ' + path + ': ' + response.status());
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await ready(page);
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
    const login = page.getByTestId('login');
    await field(login, 'username').fill(process.env.E2E_STAFF_USERNAME || 'demo.platform');
    await field(login, 'password').fill(process.env.E2E_STAFF_PASSWORD);
    await login.getByRole('button').click();
    await page.getByTestId('admin').click();
    await page.getByTestId('admin-record-list').waitFor();
    assert.equal(await page.getByRole('tab').count(), 4);
    assert.equal(await page.locator('.admin-editor').count(), 0);
    await page.screenshot({ path: 'tmp/e2e/admin-simple-desktop-ar.png', fullPage: true });
    await page.locator('.admin-search input').fill('no-matching-member-' + suffix);
    assert(await page.locator('.admin-empty').isVisible());
    await page.locator('.admin-search input').fill('');
    let form = await open(page, 'branches');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);
    form = await open(page, 'branches');
    await field(form, 'name').fill('Test simple branch ' + suffix);
    const branch = await save(page, form, 'POST', '/api/staff/branches');
    form = await open(page, 'institutions');
    await field(form, 'name').fill('Test simple college ' + suffix);
    await field(form, 'university').fill('Test university');
    await field(form, 'branchId').selectOption(branch.id);
    await save(page, form, 'POST', '/api/staff/institutions');
    form = await open(page, 'users');
    const username = 'simple.' + suffix;
    await field(form, 'username').fill(username);
    await field(form, 'password').fill('Synthetic-account!482971');
    await form.getByRole('button', { name: 'إظهار', exact: true }).click();
    assert.equal(await field(form, 'password').getAttribute('type'), 'text');
    await form.getByRole('button', { name: 'إخفاء', exact: true }).click();
    await field(form, 'role').selectOption('Branch');
    await field(form, 'branchId').selectOption(branch.id);
    await page.screenshot({ path: 'tmp/e2e/admin-simple-member-form-ar.png', fullPage: true });
    const member = await save(page, form, 'POST', '/api/staff/users');
    await page.locator('.admin-search input').fill(username);
    const row = page.locator('.admin-record').filter({ hasText: username });
    for (const active of [false, true]) {
      const [response] = await Promise.all([
        page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/users/' + member.id + '/active')),
        row.getByRole('button').click(),
      ]);
      assert(response.ok()); await ready(page);
      assert.equal((await row.locator('.admin-status').innerText()).trim(), active ? 'نشط' : 'موقوف');
    }
    form = await open(page, 'guide');
    const title = 'مقال تجريبي ' + suffix;
    await field(form, 'title').fill(title);
    await field(form, 'body').fill('محتوى تجريبي للتحقق من بساطة شاشة الإدارة.');
    assert(!await field(form, 'published').isChecked(), 'New articles start as drafts');
    const article = await save(page, form, 'PUT', /^\/api\/staff\/guide\/[a-f0-9-]+$/);
    const publicArticles = async () => (await fetch(base + '/api/guide?language=ar')).json();
    assert(!(await publicArticles()).some(item => item.id === article.id));
    await page.locator('.admin-search input').fill(title);
    await page.getByTestId('edit-article-' + article.id).click();
    form = page.getByTestId('guide');
    assert.equal(await field(form, 'body').inputValue(), 'محتوى تجريبي للتحقق من بساطة شاشة الإدارة.');
    await field(form, 'published').check();
    await save(page, form, 'PUT', '/api/staff/guide/' + article.id);
    assert((await publicArticles()).some(item => item.id === article.id));
    await page.locator('#admin-tab-users').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(100);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile management overflows');
    await page.screenshot({ path: 'tmp/e2e/admin-simple-mobile-ar.png', fullPage: true });
    await page.getByTestId('add-users').click();
    const bounds = await page.getByRole('dialog').boundingBox();
    assert(bounds.x >= 0 && bounds.x + bounds.width <= 391);
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.deepEqual(errors, []);
    console.log('Simple administration passed: tabs, search, dialogs, accounts, activation, branches, institutions, drafts, publishing, mobile RTL.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
