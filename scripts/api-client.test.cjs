const {test, after, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {buildSync} = require('esbuild');

// Compile the same TypeScript transport used by the browser into a temporary module.
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tawassol-api-test-'));
const bundle = path.join(temp, 'api.cjs');
buildSync({
  entryPoints: [path.join(__dirname, '../src/api.ts')], bundle: true, outfile: bundle,
  platform: 'node', format: 'cjs', define: {'import.meta.env.VITE_API_BASE_URL': '""'}
});
const {request, upload, sessionStore, ApiError} = require(bundle);
after(() => fs.rmSync(temp, {recursive: true, force: true}));
afterEach(() => { sessionStore.clear('student'); sessionStore.clear('staff'); });

const session = (token, overrides = {}) => ({
  token, expiresAt: new Date(Date.now() + 3600000).toISOString(), idleTimeoutSeconds: 900, ...overrides
});
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: {'Content-Type': 'application/json'}
});
const errorStatus = status => error => error instanceof ApiError && error.status === status;
function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return {promise, resolve};
}

test('missing principal session fails before making a request', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected fetch'); });
  await assert.rejects(request('/api/student/complaint', {principal:'student'}), errorStatus(401));
  assert.equal(fetch.mock.callCount(), 0);
});

test('student and staff use their own bearer tokens and private transport options', async t => {
  sessionStore.set('student', session('student-token'));
  sessionStore.set('staff', session('staff-token'));
  const fetch = t.mock.method(globalThis, 'fetch', async () => json({ok:true}));
  await request('/api/student/complaint', {principal:'student'});
  await request('/api/staff/complaints', {principal:'staff', method:'POST', body:{example:1}});
  const [student, staff] = fetch.mock.calls.map(c => c.arguments[1]);
  assert.equal(student.headers.get('Authorization'), 'Bearer student-token');
  assert.equal(staff.headers.get('Authorization'), 'Bearer staff-token');
  assert.equal(staff.headers.get('Content-Type'), 'application/json');
  assert.equal(staff.body, '{"example":1}');
  for (const options of [student, staff]) {
    assert.equal(options.credentials, 'omit');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'error');
  }
});

test('401 clears only the principal whose request failed', async t => {
  sessionStore.set('student', session('student-token'));
  sessionStore.set('staff', session('staff-token'));
  t.mock.method(globalThis, 'fetch', async () => json({title:'Expired'}, 401));
  await assert.rejects(request('/api/student/complaint', {principal:'student'}), errorStatus(401));
  assert.equal(sessionStore.get('student'), null);
  assert.equal(sessionStore.get('staff').token, 'staff-token');
});

test('a pending old 401 cannot clear a replacement login', async t => {
  const pending = deferred();
  sessionStore.set('staff', session('old-token'));
  t.mock.method(globalThis, 'fetch', () => pending.promise);
  const result = request('/api/staff/complaints', {principal:'staff'});
  sessionStore.set('staff', session('new-token'));
  pending.resolve(json({title:'Expired'}, 401));
  await assert.rejects(result, errorStatus(401));
  assert.equal(sessionStore.get('staff').token, 'new-token');
});

test('a pending old success cannot expose private data after logout', async t => {
  const pending = deferred();
  sessionStore.set('student', session('old-token'));
  t.mock.method(globalThis, 'fetch', () => pending.promise);
  const result = request('/api/student/complaint', {principal:'student'});
  sessionStore.clear('student');
  pending.resolve(json({private:'case data'}));
  await assert.rejects(result, errorStatus(401));
});

test('expired sessions are cleared before fetching', async t => {
  sessionStore.set('student', session('expired', {expiresAt:new Date(Date.now() - 1000).toISOString()}));
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected fetch'); });
  await assert.rejects(request('/api/student/complaint', {principal:'student'}), errorStatus(401));
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(sessionStore.get('student'), null);
});

test('logout while the response body is decoding rejects private data', async t => {
  const body = deferred(), started = deferred();
  sessionStore.set('student', session('old-token'));
  t.mock.method(globalThis, 'fetch', async () => ({
    ok:true, status:200, json:() => { started.resolve(); return body.promise; }
  }));
  const result = request('/api/student/complaint', {principal:'student'});
  await started.promise;
  sessionStore.clear('student');
  body.resolve({private:'case data'});
  await assert.rejects(result, errorStatus(401));
});

test('409 preserves the session and returns Problem Details', async t => {
  sessionStore.set('staff', session('staff-token'));
  t.mock.method(globalThis, 'fetch', async () => json({title:'Conflict', detail:'Reload the case'}, 409));
  await assert.rejects(request('/api/staff/complaints/id/status', {principal:'staff', body:{}}),
    error => errorStatus(409)(error) && error.message === 'Reload the case');
  assert.equal(sessionStore.get('staff').token, 'staff-token');
});

test('PDF upload sends raw file bytes with PDF content type', async t => {
  sessionStore.set('student', session('student-token'));
  const file = new File(['%PDF-1.4\n%%EOF'], 'synthetic.pdf', {type:'application/pdf'});
  const fetch = t.mock.method(globalThis, 'fetch', async () => json({id:'attachment'}, 201));
  assert.deepEqual(await upload('/api/student/attachments', file, 'student'), {id:'attachment'});
  const options = fetch.mock.calls[0].arguments[1];
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.get('Content-Type'), 'application/pdf');
  assert.equal(options.headers.get('Authorization'), 'Bearer student-token');
  assert.equal(options.body, file);
});

test('external and unsupported paths are rejected before fetching', async t => {
  sessionStore.set('staff', session('staff-token'));
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected fetch'); });
  for (const url of ['https://example.com/api/staff', '//example.com/api/staff', '/other/path']) {
    await assert.rejects(request(url, {principal:'staff'}), errorStatus(0));
  }
  assert.equal(fetch.mock.callCount(), 0);
});
