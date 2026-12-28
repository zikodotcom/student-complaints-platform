// Isolated local stack only. This creates persistent synthetic test data.
// Allow one rate-limit window between suites. This run uses seven credential requests.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { randomUUID } = require('node:crypto')
const { setTimeout: delay } = require('node:timers/promises')
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  ;({
    chromium,
  } = require('/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
}

const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:5174'
const api = process.env.E2E_API_URL || 'http://127.0.0.1:5189'
for (const url of [base, api]) {
  const parsed = new URL(url)
  assert(['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname))
  assert(
    ['http:', 'https:'].includes(parsed.protocol) &&
      parsed.pathname === '/' &&
      !parsed.username &&
      !parsed.password &&
      !parsed.search &&
      !parsed.hash,
  )
}
const platform = { username: process.env.E2E_STAFF_USERNAME, password: process.env.E2E_STAFF_PASSWORD }
assert(platform.username && platform.password, 'Set E2E_STAFF_USERNAME and E2E_STAFF_PASSWORD')
const suffix = randomUUID().slice(0, 8)
const prefix = '/api/staff/'
const browserErrors = []
const secretCode = '943267'
const secrets = [platform.username, platform.password, secretCode]
let stage = 'Startup'
const phase = (name) => {
  stage = name
  console.log(name)
}

async function apiCall(path, token, body, method = body ? 'POST' : 'GET') {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (body) headers['Content-Type'] = 'application/json'
  const res = await fetch(api + path, { method, headers, body: JSON.stringify(body), redirect: 'error' })
  assert(res.ok, method + ' ' + path + ' HTTP ' + res.status)
  return res.status === 204 ? undefined : res.json()
}

const field = (form, name) => form.locator('[name="' + name + '"]')
const visible = (locator) => locator.waitFor({ state: 'visible' })
const ready = (page) => page.locator('fieldset:not([disabled])').waitFor({ state: 'visible' })

async function submit(page, name, method, path, fill = {}) {
  const form = page.getByTestId(name)
  for (const [key, value] of Object.entries(fill)) await field(form, key).fill(value)
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === method && new URL(r.url()).pathname === path),
    form.locator('button').last().click(),
  ])
  assert(response.ok(), name + ' HTTP ' + response.status())
  await ready(page)
  assert(!(await page.getByRole('alert').count()), name + ' failed on refresh ' + browserErrors.join(', '))
  return response.status() === 204 ? undefined : response.json()
}

async function desk(browser, credentials) {
  const page = await browser.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', () => browserErrors.push('Unhandled page error'))
  page.on('response', (r) => {
    const path = new URL(r.url()).pathname
    if (!r.ok() && r.status() !== 304 && path.startsWith('/api/')) browserErrors.push(r.status() + ' ' + path)
  })
  await page.goto(base + '/?view=desk&lang=fr')
  const session = await submit(page, 'login', 'POST', prefix + 'sessions', credentials)
  secrets.push(session.token)
  return { page, session }
}

async function administer(page) {
  phase('Provisioning branch, institution and accounts')
  await page.getByTestId('admin').click()
  await page.locator('#admin-tab-branches').click()
  await page.getByTestId('add-branches').click()
  await visible(page.getByTestId('branches'))
  const branch = await submit(page, 'branches', 'POST', prefix + 'branches', {
    name: 'Test branch ' + suffix,
  })
  await page.locator('#admin-tab-institutions').click()
  await page.getByTestId('add-institutions').click()
  const institutionForm = page.getByTestId('institutions')
  await field(institutionForm, 'branchId').selectOption(branch.id)
  const institution = await submit(page, 'institutions', 'POST', prefix + 'institutions', {
    university: 'Test university ' + suffix,
    name: 'Test institution ' + suffix,
  })
  assert.equal(institution.branchId, branch.id)
  const users = []
  for (const role of ['Central', 'Central', 'Branch', 'Branch']) {
    const credentials = { username: 'admin.' + suffix + '.' + users.length, password: randomUUID() + 'Aa1!' }
    secrets.push(credentials.password)
    await page.locator('#admin-tab-users').click()
    await page.getByTestId('add-users').click()
    const usersForm = page.getByTestId('users')
    await field(usersForm, 'role').selectOption(role)
    if (role === 'Branch') await field(usersForm, 'branchId').selectOption(branch.id)
    const created = await submit(page, 'users', 'POST', prefix + 'users', credentials)
    users.push({ credentials, id: created.id })
    assert.equal(await page.getByRole('dialog').count(), 0)
  }
  phase('Changing account activation and publishing guide')
  const account = users[1]
  await page.locator('.admin-search input').fill(account.credentials.username)
  const row = page.locator('.admin-record').filter({ hasText: account.credentials.username })
  for (const active of [false, true]) {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.request().method() === 'PUT' && r.url().endsWith('/users/' + account.id + '/active'),
      ),
      row.getByRole('button').click(),
    ])
    assert.equal(response.status(), 204)
    await ready(page)
    await visible(row.getByRole('button', { name: new RegExp(active ? 'Désactiver' : 'Activer') }))
  }
  const title = 'Test article ' + suffix
  await page.locator('#admin-tab-guide').click()
  await page.getByTestId('add-guide').click()
  const guide = page.getByTestId('guide')
  await field(guide, 'language').selectOption('fr')
  await field(guide, 'title').fill(title)
  await field(guide, 'body').fill('Test article content.')
  await field(guide, 'published').check()
  await guide.locator('button[type=submit]').click()
  await ready(page)
  await page.locator('.admin-search input').fill(title)
  await page.locator('.admin-record').filter({ hasText: title }).waitFor({ state: 'visible' })
  const articles = await apiCall('/api/guide?language=fr')
  assert(articles.some((a) => a.title === title && a.body === 'Test article content.'))
  await page.getByTestId('nav-cases').click()
  await visible(page.locator('.desk-table'))
  return { institution, users }
}

async function file(institution, sensitive) {
  const payload = {
    category: sensitive ? 'Rights' : 'Academic',
    institutionId: institution.id,
    title: (sensitive ? 'Sensitive' : 'Regular') + ' test ' + suffix,
    description: 'Synthetic appeal for browser checks ' + suffix,
    name: 'Test identity ' + suffix,
    phone: '0612345678',
    sensitive,
    consentBranch: true,
    consentParliament: true,
    secretCode,
    confirmSecretCode: secretCode,
  }
  const receipt = await apiCall('/api/student/complaints', undefined, payload)
  return { ...payload, trackingNumber: receipt.trackingNumber }
}

async function refer(page, record, team, pair, officer) {
  const row = page.locator('button.desk-row, button.case-record').filter({ hasText: record.trackingNumber })
  await row.click()
  await page.locator('#case-tab-followup').click()
  const qualification = page.getByTestId('qualification')
  await visible(qualification)
  await field(qualification, 'category').selectOption(record.category)
  await submit(page, 'qualification', 'PUT', prefix + 'complaints/' + record.id + '/qualification', {
    legalAnswer: 'Student-facing test qualification ' + suffix,
  })
  await page.locator('#case-tab-history').click()
  await page.locator('summary').filter({ hasText: 'Journal des accès' }).click()
  await visible(page.locator('bdi').filter({ hasText: 'staff.read' }).first())
  await page.locator('#case-tab-followup').click()
  const form = page.getByTestId('status')
  await field(form, 'status').selectOption(team)
  await field(form, 'ownerId').selectOption(pair[0].id)
  await field(form, 'deputyId').selectOption(pair[1].id)
  if (record.sensitive) await field(form, 'officer').selectOption(officer)
  const updated = await submit(page, 'status', 'POST', prefix + 'complaints/' + record.id + '/status')
  assert.equal(updated.status, team)
  assert.equal(updated.ownerId, pair[0].id)
  assert.equal(updated.deputyId, pair[1].id)
  if (record.sensitive)
    assert.deepEqual(updated.sensitiveAccessIds.sort(), [officer, pair[0].id, pair[1].id].sort())
  await page.getByRole('button', { name: 'Retour aux dossiers' }).click()
}

async function centralChecks(browser, credentials, record) {
  phase('Recording Central correspondence with destination-specific consent')
  const { page } = await desk(browser, credentials)
  await page.locator('button.desk-row, button.case-record').filter({ hasText: record.trackingNumber }).click()
  await page.locator('#case-tab-letters').click()
  await page.getByText('Consigner un courrier', { exact: true }).click()
  const form = page.getByTestId('correspondence')
  assert(await field(form, 'shareIdentity').isDisabled())
  assert(await field(form, 'shareDocuments').isDisabled())
  await field(form, 'destination').selectOption('Parliament')
  await field(form, 'shareIdentity').check()
  await field(form, 'shareDocuments').check()
  const recipient = 'Synthetic recipient ' + suffix
  const deadline = new Date(Date.now() + 86400000)
  const letter = await submit(
    page,
    'correspondence',
    'POST',
    prefix + 'complaints/' + record.id + '/correspondence',
    {
      recipient,
      body: 'Synthetic correspondence for follow-up.',
      deadline:
        deadline.getFullYear() +
        '-' +
        String(deadline.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(deadline.getDate()).padStart(2, '0') +
        'T12:30',
    },
  )
  assert(letter.shareIdentity && letter.shareDocuments && letter.destination === 'Parliament')
  await page.locator('summary').filter({ hasText: recipient }).click()
  const reply = 'Incoming response ' + suffix
  await submit(
    page,
    'reply',
    'PUT',
    prefix + 'complaints/' + record.id + '/correspondence/' + letter.id + '/reply',
    { reply },
  )
  await visible(page.getByText(reply, { exact: false }))
  await page.getByRole('button', { name: 'Retour aux dossiers' }).click()

  phase('Checking persistent advocacy and anonymous JSON export')
  await page.getByTestId('nav-advocacy').click()
  await ready(page)
  const title = 'Test advocacy ' + suffix
  await page.getByRole('checkbox', { name: 'Grouper ' + record.trackingNumber }).check()
  await submit(page, 'advocacy', 'POST', prefix + 'advocacy', {
    title,
    publicSummary: 'Aggregate counts for test cases.',
  })
  const summary = page.locator('summary').filter({ hasText: title })
  await visible(summary)
  await page.reload()
  await visible(page.getByTestId('login'))
  assert.equal(await summary.count(), 0)
  await submit(page, 'login', 'POST', prefix + 'sessions', credentials)
  await page.getByTestId('nav-advocacy').click()
  await ready(page)
  await summary.click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /JSON/ }).click(),
  ])
  assert.equal(download.suggestedFilename(), 'advocacy.json')
  const raw = fs.readFileSync(await download.path(), 'utf8')
  const report = JSON.parse(raw)
  assert.deepEqual(Object.keys(report).sort(), ['categories', 'complaintCount', 'disclaimer', 'statuses'])
  assert.equal(report.complaintCount, 1)
  assert.deepEqual(report.categories, [{ category: record.category, count: 1 }])
  assert.deepEqual(report.statuses, [{ status: 'Central', count: 1 }])
  for (const value of [
    record.trackingNumber,
    record.id,
    record.title,
    record.description,
    record.name,
    record.phone,
    title,
    suffix,
    ...secrets,
  ]) {
    assert(!raw.includes(value), 'Export contained sensitive data')
  }
  await page.screenshot({ path: 'tmp/e2e/staff-admin-export.png', fullPage: true })
  await page.close()
}

async function run() {
  fs.mkdirSync('tmp/e2e', { recursive: true })
  const executablePath =
    process.env.CHROMIUM_PATH ||
    '/Users/mac/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell'
  const browser = await chromium.launch({
    headless: true,
    ...(fs.existsSync(executablePath) ? { executablePath } : {}),
  })
  try {
    phase('Signing into the isolated Platform account')
    const { page, session } = await desk(browser, platform)
    const { institution, users } = await administer(page)
    phase('Filing and referring regular and sensitive cases')
    const regular = await file(institution, false)
    const sensitive = await file(institution, true)
    await page.getByRole('button', { name: 'Actualiser' }).click()
    await visible(page.locator('button.desk-row, button.case-record').filter({ hasText: sensitive.trackingNumber }))
    phase('Waiting one minute for the local API request window')
    await delay(60500)
    phase('Qualifying and assigning both cases')
    const cases = await apiCall(prefix + 'complaints', session.token)
    for (const record of [regular, sensitive]) {
      record.id = cases.find((c) => c.trackingNumber === record.trackingNumber)?.id
      assert(record.id, 'Missing intake case; check Sensitive:ReaderIds for this Platform account')
    }
    await refer(page, regular, 'Central', users.slice(0, 2))
    await refer(page, sensitive, 'Branch', users.slice(2), session.user.id)
    await page.close()
    await centralChecks(browser, users[0].credentials, regular)
    phase('Checking branch access revocation')
    const branch = await desk(browser, users[2].credentials)
    const row = branch.page.locator('button.desk-row, button.case-record').filter({ hasText: sensitive.trackingNumber })
    await visible(row)
    await row.click()
    await branch.page.locator('#case-tab-messages').click()
    await visible(branch.page.getByTestId('messages'))
    const student = await apiCall('/api/student/sessions', undefined, {
      trackingNumber: sensitive.trackingNumber,
      secretCode,
    })
    secrets.push(student.token)
    await apiCall('/api/student/consents', student.token, { branch: false }, 'PUT')
    await branch.page.getByRole('button', { name: 'Actualiser' }).click()
    await visible(branch.page.getByText('Aucun dossier sur cette page', { exact: true }))
    assert.equal(await row.count(), 0)
    assert(!(await branch.page.locator('body').innerText()).includes(sensitive.title))
    assert.deepEqual(
      browserErrors.filter(
        (msg) =>
          msg !== '404 ' + prefix + 'complaints/' + sensitive.id &&
          msg !== '403 ' + prefix + 'complaints/' + sensitive.id,
      ),
      [],
    )
    console.log('Staff administration, referral, correspondence, advocacy and revocation checks passed')
  } finally {
    await browser.close()
  }
}
run().catch((error) => {
  let message = String(error.message)
  for (const secret of secrets) message = message.replaceAll(secret, '[redacted]')
  console.error(stage + ' failed: ' + message.slice(0, 800), browserErrors)
  process.exitCode = 1
})
