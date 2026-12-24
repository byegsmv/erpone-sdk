// Development | By Gsmv | Elgun Gasimov |
import { Erpone } from '../src/index.js';

const code = process.argv[2];
if (!code) throw new Error('Usage: verify-document <documentNumberOrHash>');

const doc = await new Erpone().verification.document(code);
console.log({ authentic: doc.authentic, integrity: doc.integrity, issuer: doc.issuer.name, signedAt: doc.signedAt });
