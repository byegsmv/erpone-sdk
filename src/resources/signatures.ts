// Development | By Gsmv | Elgun Gasimov |
import { type HttpClient, type RequestOptions, segment } from '../http.js';
import { ErponeConnectionError } from '../errors.js';

export type SignableType =
  | 'INVOICE' | 'DOCUMENT' | 'PAYMENT' | 'CASH_OP' | 'TRANSFER' | 'ORDER' | 'RETURN' | 'REPORT' | 'DEPOSIT_ACT';
export type SignatureParty = 'seller' | 'buyer';

export interface PartySignature {
  signed: boolean;
  signedAt: string | null;
  fullName: string | null;
  personId: string | null;
  method: string | null;
}

export interface SignatureStatus {
  entityType: SignableType;
  entityId: string;
  docNumber: string;
  title: string;
  signed: boolean;
  signedBoth: boolean;
  documentUrl: string;
  pendingOperationId: string | null;
  seller: PartySignature;
  buyer: PartySignature;
}

export interface SignatureRequest {
  party?: SignatureParty;
  expectedFin?: string;
  expectedName?: string;
}

export interface StartedSignature {
  operationId: string;
  party: SignatureParty;
  qrUrl: string;
  docNumber: string;
  title: string;
  documentUrl: string;
}

export interface SharedSignature {
  operationId: string;
  qrUrl: string;
  party: SignatureParty;
  phone: string;
  sent: boolean;
  error: string | null;
  documentUrl?: string;
}

export interface PendingSignature {
  operationId: string;
  createdAt: string;
  entityType: SignableType;
  entityId: string | null;
  docNumber: string | null;
  docType: string | null;
  title: string;
}

export interface WaitOptions extends RequestOptions {
  until?: SignatureParty | 'both';
  intervalMs?: number;
  maxWaitMs?: number;
}

export class Signatures {
  constructor(private readonly http: HttpClient) {}

  pending(options?: RequestOptions): Promise<{ items: PendingSignature[]; count: number }> {
    return this.http.data('/signatures/pending', { ...options });
  }

  status(type: SignableType, id: string, options?: RequestOptions): Promise<SignatureStatus> {
    return this.http.data(`${this.#path(type, id)}/status`, { ...options });
  }

  start(type: SignableType, id: string, request: SignatureRequest = {}, options?: RequestOptions): Promise<StartedSignature> {
    return this.http.data(`${this.#path(type, id)}/start`, { ...options, method: 'POST', body: request });
  }

  share(type: SignableType, id: string, request: SignatureRequest & { phone: string }, options?: RequestOptions): Promise<SharedSignature> {
    return this.http.data(`${this.#path(type, id)}/share`, { ...options, method: 'POST', body: request });
  }

  remind(type: SignableType, id: string, request: { phone: string; party?: SignatureParty }, options?: RequestOptions): Promise<SharedSignature> {
    return this.http.data(`${this.#path(type, id)}/remind`, { ...options, method: 'POST', body: request });
  }

  cancel(type: SignableType, id: string, reason?: string, options?: RequestOptions): Promise<{ cancelled: number; code: string }> {
    return this.http.data(`${this.#path(type, id)}/cancel-signature`, { ...options, method: 'POST', body: { reason } });
  }

  async waitUntilSigned(type: SignableType, id: string, options: WaitOptions = {}): Promise<SignatureStatus> {
    const { until = 'both', intervalMs = 5_000, maxWaitMs = 10 * 60_000, ...request } = options;
    const deadline = Date.now() + maxWaitMs;
    for (;;) {
      const status = await this.status(type, id, request);
      if (until === 'both' ? status.signedBoth : status[until].signed) return status;
      if (Date.now() + intervalMs > deadline) throw new ErponeConnectionError('Signature was not completed in time', true);
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => { clearTimeout(timer); reject(request.signal!.reason); };
        const timer = setTimeout(() => { request.signal?.removeEventListener('abort', onAbort); resolve(); }, Math.max(1_000, intervalMs));
        request.signal?.addEventListener('abort', onAbort, { once: true });
      });
    }
  }

  #path(type: SignableType, id: string): string {
    return `/signatures/${segment(type)}/${segment(id)}`;
  }
}
