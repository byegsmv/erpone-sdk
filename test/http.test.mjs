// Development | By Gsmv | Elgun Gasimov |
import assert from 'node:assert/strict';
import test from 'node:test';
import { inspect } from 'node:util';
import { Erpone, ErponeApiError, ErponeConfigError, ErponeConnectionError } from '../dist/index.js';

const KEY = 'unit-test-key';
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function stub(...replies) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url: String(url), ...init, body: init.body ? JSON.parse(init.body) : undefined });
    const next = replies.length > 1 ? replies.shift() : replies[0];
    if (next instanceof Error) throw next;
    return next.clone();
  };
  return { calls, client: new Erpone({ apiKey: KEY, fetch }) };
}

test('refuses insecure, unknown and credentialed hosts', () => {
  for (const baseUrl of ['http://erpone.az', 'https://erpone.az.evil.test', 'https://evilerpone.az', 'https://u:p@erpone.az', 'nope']) {
    assert.throws(() => new Erpone({ apiKey: KEY, baseUrl }), ErponeConfigError, baseUrl);
  }
  new Erpone({ apiKey: KEY, baseUrl: 'https://company.erpone.az' });
  new Erpone({ apiKey: KEY, baseUrl: 'https://erp.example.test', allowCustomHost: true });
});

test('refuses to run in a browser', () => {
  globalThis.window = {}; globalThis.document = {};
  try { assert.throws(() => new Erpone({ apiKey: KEY }), /server-side/); }
  finally { delete globalThis.window; delete globalThis.document; }
});

test('never exposes the key through inspection, serialization or errors', async () => {
  const { client } = stub(new Error(`failed ${KEY}`));
  assert.ok(!inspect(client, { depth: 10, showHidden: true }).includes(KEY));
  assert.ok(!JSON.stringify(client).includes(KEY));
  await assert.rejects(client.subsidies.create({}), e => e instanceof ErponeConnectionError && !inspect(e).includes(KEY));
});

test('sends the key only when required and never follows redirects', async () => {
  const { client, calls } = stub(json({ success: true, data: {} }));
  await client.orders.get('1');
  await client.verification.document('A 1/2');
  await client.automation.triggerWebhook('p', 's', { a: 1 });
  assert.equal(calls[0].headers['x-api-key'], KEY);
  assert.equal(calls[1].headers['x-api-key'], undefined);
  assert.equal(calls[2].headers['x-api-key'], undefined);
  assert.ok(calls[1].url.endsWith('/api/public/verify/document/A%201%2F2'));
  assert.ok(calls.every(c => c.redirect === 'error' && !c.url.includes(KEY)));
});

test('rejects path traversal identifiers', async () => {
  const { client, calls } = stub(json({ data: {} }));
  for (const id of ['..', '.', '', ' ']) await assert.rejects(async () => client.orders.get(id), ErponeConfigError);
  await client.orders.get('../../users');
  assert.ok(calls[0].url.endsWith('/api/orders/..%2F..%2Fusers'));
});

test('drops credential-like fields at any depth and keeps business fields', async () => {
  const { client } = stub(json({ data: { items: [{ id: '1', accessToken: 'x', nested: { smsOtpHash: 'x', otpCode: 'x', contentHash: 'h', notPaid: 1 } }] } }));
  const res = await client.formalDocuments.list();
  assert.deepEqual(res.items[0], { id: '1', nested: { contentHash: 'h', notPaid: 1 } });
});

test('invoices expose documented fields only', async () => {
  const { client } = stub(json({ data: { id: 'i', invoiceNumber: 'N', surprise: 'x', items: [{ id: 'l', product: { cost: 1 } }] } }));
  const inv = await client.invoices.get('i');
  assert.equal(inv.invoiceNumber, 'N');
  assert.ok(!('surprise' in inv) && !('product' in inv.items[0]));
});

test('returns the webhook secret once from automation.create', async () => {
  const { client } = stub(json({ plan: { id: 'p' }, webhookSecret: 'shown-once' }));
  assert.equal((await client.automation.create({ name: 'n', trigger: 'WEBHOOK', steps: [] })).webhookSecret, 'shown-once');
});

test('retries reads and keyed writes with one stable key', async () => {
  const { client, calls } = stub(json({}, 503), json({ data: { order: {} } }));
  await client.orders.create({ items: [] });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].body.idempotencyKey, calls[1].body.idempotencyKey);
  assert.equal(calls[0].body.autoRun, false);
});

test('never retries writes without server-side duplicate protection', async () => {
  const { client, calls } = stub(json({}, 503));
  await assert.rejects(client.subsidies.spend('a', { kind: 'CASH_OUT', amount: 1 }), ErponeApiError);
  await assert.rejects(client.network.ship({ storeBranchId: 'b', items: [] }), ErponeApiError);
  assert.equal(calls.length, 2);
});

test('honours retry-after and gives up when it is too long', async () => {
  const a = stub(json({}, 429, { 'retry-after': '0' }), json({ data: {} }));
  await a.client.orders.get('1');
  assert.equal(a.calls.length, 2);
  const b = stub(json({}, 429, { 'retry-after': '900' }));
  await assert.rejects(b.client.orders.get('1'), e => e.isRateLimited && e.retryAfterSeconds === 900);
  assert.equal(b.calls.length, 1);
});

test('normalizes every error shape and hides server internals', async () => {
  const cases = [
    [{ error: { code: 'X', message: 'm' } }, 403, 'X', 'm'],
    [{ error: 'plain', code: 'Y' }, 409, 'Y', 'plain'],
    [{ message: 'top' }, 404, 'HTTP_404', 'top'],
    [{ error: 'SELECT secret FROM t' }, 500, 'HTTP_500', 'Erpone service error'],
  ];
  for (const [body, status, code, message] of cases) {
    await assert.rejects(stub(json(body, status)).client.orders.get('1'), e => e.code === code && e.message === message && e.status === status);
  }
});

test('assistant always asks the server for approval mode', async () => {
  const { client, calls } = stub(json({ data: { message: '' } }));
  await client.assistant.ask('a');
  await client.assistant.propose('b');
  assert.deepEqual(calls.map(c => [c.body.allowWrite, c.body.autoMode]), [[false, false], [true, false]]);
});

test('reports approval instead of a completed transfer', async () => {
  const { client } = stub(json({ data: { approvalId: 'a', code: 'T' }, approvalRequired: true }, 202));
  const r = await client.inventory.transfer({ originWarehouseId: 'a', destWarehouseId: 'b', productId: 'p', quantity: 1 });
  assert.deepEqual(r, { approvalId: 'a', code: 'T', approvalRequired: true });
});

test('propagates caller cancellation', async () => {
  const client = new Erpone({ apiKey: KEY, fetch: (_u, i) => new Promise((_, r) => i.signal.addEventListener('abort', () => r(i.signal.reason))) });
  const reason = new Error('stop');
  const c = new AbortController();
  setTimeout(() => c.abort(reason), 10);
  await assert.rejects(client.orders.get('1', { signal: c.signal }), e => e === reason);
});

test('stops waiting for a signature when cancelled or out of time', async () => {
  const { client } = stub(json({ data: { signedBoth: false, seller: { signed: true }, buyer: { signed: false } } }));
  await assert.rejects(client.signatures.waitUntilSigned('INVOICE', 'i', { maxWaitMs: 1 }), e => e.timedOut === true);
  assert.equal((await client.signatures.waitUntilSigned('INVOICE', 'i', { until: 'seller' })).seller.signed, true);
  const c = new AbortController();
  setTimeout(() => c.abort(new Error('stop')), 20);
  await assert.rejects(client.signatures.waitUntilSigned('INVOICE', 'i', { signal: c.signal }), /stop/);
});
