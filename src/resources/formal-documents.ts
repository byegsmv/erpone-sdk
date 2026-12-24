// Development | By Gsmv | Elgun Gasimov |
import { type HttpClient, type RequestOptions, segment } from '../http.js';

export type FormalKind = 'CONTRACT' | 'ACT' | 'AGREEMENT' | 'OTHER';
export type FormalStatus = 'DRAFT' | 'SIGNING' | 'COMPLETED' | 'CANCELLED';
export type PartyType = 'LEGAL_ENTITY' | 'COMPANY_OWNER' | 'SOLE_PROPRIETOR' | 'CITIZEN';

export interface FormalPartyInput {
  partyType: PartyType;
  displayName: string;
  fin: string;
  voen?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface FormalParty {
  id: string;
  order: number;
  displayName: string;
  partyType: PartyType;
  partyTypeLabel: string;
  fin: string;
  voen: string | null;
  status: string;
  signedAt: string | null;
  signerFullName: string | null;
}

export interface FormalDocument {
  id: string;
  number: string;
  title: string;
  kind: FormalKind;
  kindLabel: string;
  source: 'TEXT' | 'UPLOAD';
  status: FormalStatus;
  contentHash: string | null;
  textBody: string | null;
  hasFile: boolean;
  fileName: string | null;
  fileSize: number | null;
  editable: boolean;
  signedCount: number;
  partyCount: number;
  createdAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  parties: FormalParty[];
}

export interface SigningLink {
  partyId: string;
  displayName: string;
  url: string | null;
  sentWhatsApp: boolean;
  sentEmail: boolean;
}

export class FormalDocuments {
  constructor(private readonly http: HttpClient) {}

  list(query: { status?: FormalStatus; take?: number; skip?: number } = {}, options?: RequestOptions): Promise<{ items: FormalDocument[]; total: number; take: number; skip: number }> {
    return this.http.data('/formal-docs', { ...options, query });
  }

  get(id: string, options?: RequestOptions): Promise<FormalDocument> {
    return this.http.data(`/formal-docs/${segment(id)}`, { ...options });
  }

  create(input: { title: string; kind?: FormalKind; source?: 'TEXT' | 'UPLOAD'; textBody?: string; parties?: FormalPartyInput[] }, options?: RequestOptions): Promise<FormalDocument> {
    return this.http.data('/formal-docs', { ...options, method: 'POST', body: input });
  }

  update(id: string, input: { title?: string; kind?: FormalKind; textBody?: string }, options?: RequestOptions): Promise<FormalDocument> {
    return this.http.data(`/formal-docs/${segment(id)}`, { ...options, method: 'PUT', body: input });
  }

  setParties(id: string, parties: FormalPartyInput[], options?: RequestOptions): Promise<FormalDocument> {
    return this.http.data(`/formal-docs/${segment(id)}/parties`, { ...options, method: 'PUT', body: { parties } });
  }

  uploadPdf(id: string, file: { fileName: string; content: Uint8Array }, options?: RequestOptions): Promise<{ fileName: string; fileSize: number; contentHash: string | null }> {
    const fileBase64 = Buffer.from(file.content).toString('base64');
    return this.http.data(`/formal-docs/${segment(id)}/file`, { ...options, method: 'POST', body: { fileName: file.fileName, fileBase64 } });
  }

  startSigning(id: string, options?: RequestOptions): Promise<{ status: FormalStatus; links: SigningLink[]; document: FormalDocument }> {
    return this.http.data(`/formal-docs/${segment(id)}/start`, { ...options, method: 'POST', body: {} });
  }

  signingLink(id: string, partyId: string, options?: RequestOptions): Promise<{ url: string; expiresInDays: number }> {
    return this.http.data(`/formal-docs/${segment(id)}/parties/${segment(partyId)}/link`, { ...options, method: 'POST', body: {} });
  }

  cancel(id: string, reason?: string, options?: RequestOptions): Promise<FormalDocument> {
    return this.http.data(`/formal-docs/${segment(id)}/cancel`, { ...options, method: 'POST', body: { reason } });
  }

  pdf(id: string, options?: RequestOptions): Promise<Uint8Array> {
    return this.http.bytes(`/formal-docs/${segment(id)}/pdf`, { ...options });
  }
}
