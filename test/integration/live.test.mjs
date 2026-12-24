// Development | By Gsmv | Elgun Gasimov |
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { Erpone, ErponeApiError } from '../../dist/index.js';

const { ERPONE_TEST_URL: baseUrl, ERPONE_TEST_KEY: apiKey } = process.env;
const local = baseUrl && ['localhost', '127.0.0.1'].includes(new URL(baseUrl).hostname);

test('live flow against a disposable local installation', { skip: !local || !apiKey }, async t => {
  const erp = new Erpone({ apiKey, baseUrl });
  const run = randomUUID().slice(0, 8);
  const [origin, dest] = await erp.inventory.warehouses();
  const due = new Date(Date.now() + 864e5).toISOString();
  let product, invoice;

  await t.test('product and stock', async () => {
    product = await erp.inventory.createProduct({ name: `Item ${run}`, sellingPrice: 10, purchasePrice: 5, openingQuantity: 100, warehouseId: origin.id });
    assert.ok((await erp.inventory.stock()).items.some(i => i.productId === product.id && i.quantity === 100));
  });

  await t.test('transfer is applied once per key', async () => {
    const input = { originWarehouseId: origin.id, destWarehouseId: dest.id, productId: product.id, quantity: 10, idempotencyKey: randomUUID() };
    const first = await erp.inventory.transfer(input);
    const second = await erp.inventory.transfer(input);
    assert.deepEqual([first.approvalRequired, first.duplicate, second.duplicate], [false, false, true]);
  });

  await t.test('offline count is applied once', async () => {
    const lines = [{ clientLineId: randomUUID(), productId: product.id, countedQuantity: 89, systemQuantityAtCount: 90 }];
    assert.equal((await erp.inventory.submitCount(origin.id, lines)).applied, 1);
    assert.equal((await erp.inventory.submitCount(origin.id, lines)).duplicates, 1);
  });

  await t.test('order flow, replay and shortage', async () => {
    const key = randomUUID();
    const a = await erp.orders.create({ items: [{ productId: product.id, quantity: 1 }], idempotencyKey: key });
    const b = await erp.orders.create({ items: [{ productId: product.id, quantity: 1 }], idempotencyKey: key });
    assert.equal(a.order.id, b.order.id);
    assert.equal(a.order.state, 'CREATED');
    const done = await erp.orders.advance(a.order.id);
    assert.equal(done.order.state, 'COMPLETED');
    assert.ok((await erp.orders.get(a.order.id)).transitions.length >= 5);
    const short = await erp.orders.create({ items: [{ productId: product.id, quantity: 9999 }], autoRun: true });
    assert.equal(short.flow, 'BLOCKED');
    assert.equal(short.shortages[0].required, 9999);
    assert.ok((await erp.orders.list({ state: 'BLOCKED_STOCK' })).items.length);
  });

  await t.test('invoice and payment', async () => {
    invoice = await erp.invoices.create({ customerName: `Customer ${run}`, dueDate: due, branchId: origin.branchId, items: [{ productId: product.id, description: product.name, quantity: 2, unitPrice: 10 }] });
    assert.equal((await erp.invoices.get(invoice.id)).items.length, 1);
    const key = randomUUID();
    const pay = () => erp.payments.create({ invoiceId: invoice.id, amount: 5, method: 'BANK_TRANSFER', idempotencyKey: key });
    assert.equal((await pay()).id, (await pay()).id);
    assert.equal((await erp.payments.lookup(invoice.invoiceNumber)).paidAmount, 5);
    assert.ok((await erp.invoices.list()).summary.count > 0);
  });

  await t.test('signatures and public verification', async () => {
    const status = await erp.signatures.status('INVOICE', invoice.id);
    assert.equal(status.signedBoth, false);
    assert.ok(Array.isArray((await erp.signatures.pending()).items));
    const verified = await new Erpone({ baseUrl }).verification.document(status.docNumber);
    assert.equal(verified.docNumber, status.docNumber);
    await assert.rejects(erp.verification.document('missing-' + run), e => e.isNotFound);
  });

  await t.test('formal document', async () => {
    const party = (displayName, fin) => ({ partyType: 'CITIZEN', displayName, fin });
    const doc = await erp.formalDocuments.create({ title: `Contract ${run}`, kind: 'CONTRACT', textBody: 'Text', parties: [party('First Party', 'AAAAAA1'), party('Second Party', 'AAAAAA2')] });
    assert.equal(doc.partyCount, 2);
    assert.equal(Buffer.from(await erp.formalDocuments.pdf(doc.id)).subarray(0, 4).toString(), '%PDF');
    const link = await erp.formalDocuments.signingLink(doc.id, doc.parties[0].id);
    assert.match(link.url, /^https?:/);
    assert.equal((await erp.formalDocuments.cancel(doc.id, 'test')).status, 'CANCELLED');
  });

  await t.test('store network', async () => {
    assert.ok((await erp.network.stores()).length >= 2);
    const sent = await erp.network.ship({ storeBranchId: dest.branchId, warehouseId: origin.id, items: [{ productId: product.id, quantity: 3, unitPrice: 8 }] });
    assert.equal((await erp.network.acceptShipment(sent.id)).status, 'DELIVERED');
    await assert.rejects(erp.network.acceptShipment(sent.id), e => e.isConflict);
    await erp.network.returnGoods({ originalInvoiceId: sent.id, items: [{ productId: product.id, quantity: 1, unitPrice: 8 }] });
    assert.ok((await erp.network.shipments()).length && (await erp.network.stock()).length && (await erp.network.sales()).length);
  });

  await t.test('subsidy 25/75 split and restricted funds', async () => {
    const act = await erp.subsidies.create({ ektisNumber: `E-${run}`, ektisDate: '2026-01-01', farmerName: 'Farmer', totalAmount: 1000, activate: true });
    assert.deepEqual([act.cashBalance, act.restrictedBalance], [250, 750]);
    await assert.rejects(erp.subsidies.spend(act.id, { kind: 'CASH_OUT', amount: 251 }), e => e.code === 'RESTRICTED_FUNDS');
    assert.equal((await erp.subsidies.spend(act.id, { kind: 'PURCHASE', amount: 100, invoiceId: invoice.id })).restrictedBalance, 650);
    assert.ok((await erp.subsidies.list()).acts.length);
  });

  await t.test('deposit act', async () => {
    const act = await erp.depositActs.create({ rows: [{ name: 'Row', amount: 50 }] });
    assert.equal(act.status, 'PENDING');
    assert.equal((await erp.depositActs.get(act.id)).totalAmount, 50);
    assert.equal((await erp.depositActs.cancel(act.id)).status, 'CANCELLED');
  });

  await t.test('agents and assistant', async () => {
    const agents = await erp.agents.list();
    const stock = agents.find(a => a.type === 'STOCK');
    assert.equal((await erp.agents.run(stock.id, randomUUID())).status, 'SUCCEEDED');
    assert.ok(Array.isArray(await erp.agents.proposals()));
    const reply = await erp.assistant.ask('Anbar qalığını göstər');
    assert.equal(typeof reply.message, 'string');
    assert.equal(reply.requiresConfirmation, false);
    const count = async () => (await erp.invoices.list()).summary.count;
    const before = await count();
    const proposal = await erp.assistant.propose(`Customer ${run} üçün 1 ədəd Item ${run} satış qaiməsi yaz`);
    assert.equal(proposal.requiresConfirmation, true);
    assert.equal(proposal.plan.state, 'awaiting');
    assert.equal(await count(), before);
    const { plan } = await erp.assistant.approveStep(proposal.plan.id, proposal.plan.current);
    assert.equal(plan.state, 'completed');
    assert.equal(await count(), before + 1);
  });

  await t.test('automation and webhook', async () => {
    const catalog = await erp.automation.catalog();
    assert.ok(catalog.steps.length);
    const { plan, webhookSecret } = await erp.automation.create({ name: `Hook ${run}`, trigger: 'WEBHOOK', status: 'ACTIVE', steps: [{ action: 'STOP', config: {} }] });
    assert.ok(webhookSecret);
    assert.equal((await erp.automation.get(plan.id)).id, plan.id);
    assert.ok((await erp.automation.dryRun(plan.id)).steps);
    await assert.rejects(erp.automation.triggerWebhook(plan.id, 'wrong'), e => e.isAuth);
    assert.ok((await erp.automation.triggerWebhook(plan.id, webhookSecret, { source: 'test' })).runId);
    await erp.automation.delete(plan.id);
  });

  await t.test('analytics', async () => {
    assert.ok((await erp.analytics.salesForecast()).forecast.method);
    assert.ok((await erp.analytics.stockOut()).items.length);
    assert.ok((await erp.analytics.customerRisk()).items);
    assert.ok((await erp.analytics.margin({ groupBy: 'product' })).totals);
    assert.ok((await erp.analytics.executive()).kpis);
  });

  await t.test('invalid key', async () => {
    await assert.rejects(new Erpone({ apiKey: 'invalid', baseUrl }).orders.list(), e => e instanceof ErponeApiError && e.isAuth);
  });
});
