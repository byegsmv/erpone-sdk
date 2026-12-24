// Development | By Gsmv | Elgun Gasimov |
import { type HttpClient, type RequestOptions, segment } from '../http.js';

export interface VerifiedDocument {
  authentic: boolean;
  integrity: 'MATCH' | 'MISMATCH' | 'UNVERIFIABLE';
  coverage: string;
  note: string | null;
  docNumber: string;
  entityType: string;
  status: string;
  signedAt: string | null;
  createdAt: string;
  issuer: { name: string; voen: string | null; slug: string | null; logoUrl: string | null };
  invoice: {
    invoiceNumber: string;
    type: string;
    date: string;
    totalAmount: number | null;
    currency: string;
    buyerName: string | null;
    buyerVoen: string | null;
  } | null;
  detailsLimited: boolean;
  checkedAt: string;
}

export class Verification {
  constructor(private readonly http: HttpClient) {}

  document(numberOrHash: string, options?: RequestOptions): Promise<VerifiedDocument> {
    return this.http.data(`/public/verify/document/${segment(numberOrHash)}`, { ...options, anonymous: true });
  }
}
