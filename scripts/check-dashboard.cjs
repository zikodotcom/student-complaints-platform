const assert = require('node:assert/strict');
const fs = require('node:fs');
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require('/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:8081';
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), 'Use a local test stack');
const password = process.env.E2E_STAFF_PASSWORD;
assert(password, 'Set E2E_STAFF_PASSWORD');

async function run() {
  const local = '/Users/mac/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell';
  const executablePath = process.env.CHROMIUM_PATH || local;
  const browser = await chromium.launch({ headless: true, ...(fs.existsSync(executablePath) ? { executablePath } : {}) });
  const errors = [];
  fs.mkdirSync('tmp/e2e', { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/?view=desk&lang=fr');
    assert.equal(await page.locator('.staff-sidebar').count(), 0, 'Sidebar requires authentication');
    const login = page.getByTestId('login');
    await login.locator('[name=username]').fill(process.env.E2E_STAFF_USERNAME || 'demo.platform');
    await login.locator('[name=password]').fill(password);
    await login.getByRole('button').click();
    await page.locator('.staff-stats').waitFor();
    await page.getByTestId('nav-cases').waitFor({ state: 'visible' });
    assert(await page.locator('.staff-sidebar').isVisible());
    assert(!await page.locator('.masthead').isVisible());
    assert(!await page.locator('.site-footer').isVisible());
    assert.equal(await page.locator('.staff-stat-card').count(), 6);
    await page.screenshot({ path: 'tmp/e2e/dashboard-desktop-fr.png', fullPage: true });
    await page.getByTestId('nav-cases').click();
    await page.getByRole('heading', { name: 'Dossiers accessibles' }).waitFor();
    assert.equal(await page.getByTestId('nav-cases').getAttribute('aria-current'), 'page');
    assert.equal(await page.locator('.staff-stats').count(), 0);
    const firstCase = page.locator('.desk-table button.case-record').first();
    if (await firstCase.count()) {
      await firstCase.click();
      await page.getByRole('button', { name: 'Retour aux dossiers', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Retour aux dossiers', exact: true }).click();
    }
    await page.getByTestId('nav-correspondence').click();
    await page.locator('.staff-correspondence-list').waitFor();
    await page.getByTestId('admin').click();
    await page.getByTestId('admin-record-list').waitFor();
    assert.equal(await page.getByRole('tab').count(), 4);
    assert.equal(await page.getByRole('dialog').count(), 0);
    await page.getByTestId('nav-overview').click();
    await page.locator('.staff-stats').waitFor();
    await page.locator('.staff-language').selectOption('ar');
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    const sidebar = await page.locator('.staff-sidebar').boundingBox();
    const main = await page.locator('.staff-main').boundingBox();
    assert(sidebar.x > main.x, 'RTL sidebar should appear on the right');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    assert(!await page.locator('.staff-sidebar').isVisible());
    const toggle = page.getByRole('button', { name: 'فتح القائمة', exact: true });
    await toggle.click();
    assert(await page.locator('.staff-sidebar').isVisible());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert(await toggle.evaluate(element => document.activeElement === element), 'Escape restores menu focus');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile dashboard overflows');
    await page.screenshot({ path: 'tmp/e2e/dashboard-mobile-ar.png', fullPage: true });
    await toggle.click();
    await page.getByTestId('nav-cases').click();
    await page.locator('.desk-table').waitFor();
    assert(!await page.locator('.staff-sidebar').isVisible(), 'Navigation closes the drawer');
    await page.getByRole('button', { name: 'فتح القائمة', exact: true }).click();
    await page.getByTestId('logout').click();
    await page.getByTestId('login').waitFor();
    assert.equal(await page.locator('.staff-sidebar').count(), 0);
    assert(await page.locator('.masthead').isVisible());
    assert.deepEqual(errors, []);
    console.log('Dashboard passed: sidebar navigation, cases, management, Arabic RTL, mobile drawer, keyboard focus, logout.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
