// Development | By Gsmv | Elgun Gasimov |
import { Erpone } from '../src/index.js';

const [invoiceId, phone] = process.argv.slice(2);
if (!invoiceId || !phone) throw new Error('Usage: sign-invoice <invoiceId> <buyerPhone>');

const erp = new Erpone({ apiKey: process.env.ERPONE_API_KEY });
const request = await erp.signatures.share('INVOICE', invoiceId, { party: 'buyer', phone });
console.log(request.sent ? 'Sent' : request.error);

const signed = await erp.signatures.waitUntilSigned('INVOICE', invoiceId, { until: 'buyer' });
console.log(signed.buyer.signedAt, signed.documentUrl);
