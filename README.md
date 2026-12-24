# Erpone SDK

TypeScript client for [Erpone.az](https://erpone.az), a multi-tenant ERP built for businesses in Azerbaijan. Zero runtime dependencies, Node.js 20.19+.

[Azərbaycanca](README.az.md)

Azerbaijani ERP integrations have to deal with things general-purpose ERP clients do not model: SİMA biometric signatures, EKTİS farm subsidies with a restricted balance, FİN and VÖEN identities. This SDK makes them typed, tested building blocks.

## What you can build

| Module | What it does | Key scope |
|---|---|---|
| `signatures` | SİMA e-signature on nine kinds of record (invoice, payment, transfer, order, return and more), seller and buyer separately, sent to the signer by WhatsApp | `DOCUMENTS` |
| `formalDocuments` | Contracts and acts signed by 2–20 parties: companies, sole proprietors or citizens, each bound to a FİN | `DOCUMENTS` |
| `verification` | Public authenticity check of a document by number or hash, without an API key | none |
| `assistant` | Azerbaijani natural-language commands. Changes come back as a plan and run step by step after you approve | `AI_ENGINE` |
| `agents` | Stock, finance, sales and pricing agents that propose purchase orders, reminders and price changes for approval | `AI_ENGINE` |
| `orders` | Order state machine: stock check → invoice → delivery → payment, with exact shortages when it stops | `INVOICES` |
| `subsidies` | EKTİS subsidy acts with a 25% cash / 75% restricted balance; the server rejects cashing out restricted funds | `AGRO_SUBSIDY` |
| `depositActs` | Deposit handover acts with separate giver and receiver confirmation | `DEPOSITS` |
| `network` | Shipments, acceptance, returns, stock and sales across a store network | `STORE_NETWORK` |
| `inventory` | Offline-safe stock counts and transfers that turn into approval requests when a branch lacks permission | `INVENTORY` |
| `automation` | Scheduled, event-driven and webhook workflows with a dry run | `AI_ENGINE` |
| `analytics` | Sales forecast, stock-out dates, customer payment risk and margin | `BI` |

`invoices` (`INVOICES`) and `payments` (`PAYMENTS`) cover the everyday flow. A key with selected modules reaches only the matching scopes.

## Install

The package is not on npm yet. Build it from source:

```bash
npm ci
npm pack
npm install ./erpone-sdk-0.1.0.tgz   # run in your own project
```

## Start

An Erpone administrator creates the API key in the panel. Bind it to a dedicated user with the smallest role that works, select only the modules you need, and set an expiry date. The key acts with that user's role and branch.

```ts
import { Erpone } from '@erpone/sdk';

const erp = new Erpone({ apiKey: process.env.ERPONE_API_KEY });
```

### Get an invoice signed with SİMA

```ts
await erp.signatures.share('INVOICE', invoiceId, { party: 'buyer', phone });
const status = await erp.signatures.waitUntilSigned('INVOICE', invoiceId, { until: 'buyer' });
```

A signing link is valid for 10 minutes.

### Let the assistant prepare, then approve

```ts
const reply = await erp.assistant.propose(command);
if (reply.plan?.state === 'awaiting' && reply.plan.current !== null) {
  console.log(reply.plan.steps[reply.plan.current]?.summary);
  await erp.assistant.approveStep(reply.plan.id, reply.plan.current);
}
```

`ask()` does not change ERP records. A command that asks for the end-of-day report to be sent does send it.

### Run an order

```ts
const { order } = await erp.orders.create({ items, customerId, idempotencyKey });
const { flow, shortages } = await erp.orders.advance(order.id);
```

`advance()` runs the whole flow, including the invoice, delivery and payment records. `create()` only starts it when you pass `autoRun: true`.

### Spend a farm subsidy

```ts
const act = await erp.subsidies.get(actId);
console.log(act.cashBalance, act.restrictedBalance);
await erp.subsidies.spend(act.id, { kind: 'PURCHASE', amount, invoiceId });
```

### Verify a document

```ts
const doc = await new Erpone().verification.document(code);
console.log(doc.authentic, doc.integrity);
```

More in [`examples/`](examples).

## Errors and retries

```ts
import { ErponeApiError } from '@erpone/sdk';

try {
  await erp.payments.create({ invoiceId, amount, method: 'CASH', idempotencyKey });
} catch (error) {
  if (error instanceof ErponeApiError && error.isConflict) console.error(error.code, error.message);
}
```

- Reads are retried twice on connection errors, 408, 429 and 502–504.
- `orders.create`, `invoices.create`, `payments.create` and `inventory.submitCount` are retried too, because the server detects duplicates. Store your own `idempotencyKey` if a job can restart.
- Every other write runs once. After a timeout, check the record before you repeat it.

## Security

- Server-side only. The client refuses to start in a browser.
- The key goes only to `erpone.az` and its subdomains over HTTPS. Self-hosted installations need `allowCustomHost: true`.
- Redirects are refused, so the key cannot be forwarded to another host.
- Credential-like response fields are removed. This includes temporary passwords, which stay in the panel.

See [SECURITY.md](SECURITY.md).

## Development

```bash
npm ci
npm run typecheck
npm test
npm run leak-check
```

`npm run test:integration` runs all modules against a disposable local installation (`ERPONE_TEST_URL`, `ERPONE_TEST_KEY`). It writes data, so it refuses any host other than localhost.

MIT © Elgun Gasimov. The licence covers this SDK, not the Erpone.az platform.
