// Development | By Gsmv | Elgun Gasimov |
import { randomUUID } from 'node:crypto';
import { type HttpClient, type RequestOptions, segment } from '../http.js';

export type PaymentMethod = 'CASH' | 'POS_CARD' | 'BANK_TRANSFER' | 'ONLINE' | 'MIXED';

export interface InvoiceItem {
  id: string;
  productId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discount: number;
  totalPrice: number;
  vatApplicable: boolean;
}

export interface Invoice {
  id: string;
  branchId: string;
  customerId: string | null;
  supplierId: string | null;
  invoiceNumber: string;
  type: string;
  status: string;
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  paidAmount: number;
  currencyCode: string;
  dueDate: string;
  paymentMethod: PaymentMethod | null;
  notes: string | null;
  verificationStatus: string;
  createdAt: string;
  items: InvoiceItem[];
}

export type CreatedInvoice = Omit<Invoice, 'items'>;

export interface InvoiceInput {
  type?: 'SALES' | 'PURCHASE' | 'RETURN';
  customerId?: string;
  customerName?: string;
  customerVoen?: string;
  customerPhone?: string;
  supplierId?: string;
  supplierName?: string;
  dueDate: string;
  paymentMethod?: PaymentMethod;
  warehouseId?: string;
  branchId?: string;
  notes?: string;
  idempotencyKey?: string;
  items: Array<{ productId?: string; description: string; quantity: number; unitPrice: number; discountPercent?: number; vatApplicable?: boolean }>;
}

export interface Payment {
  id: string;
  branchId: string;
  invoiceId: string;
  customerId: string | null;
  method: PaymentMethod;
  amount: number;
  currencyCode: string;
  status: string;
  note: string | null;
  createdAt: string;
}

const INVOICE_FIELDS = [
  'id', 'branchId', 'customerId', 'supplierId', 'invoiceNumber', 'type', 'status', 'subtotal', 'vatRate', 'vatAmount',
  'totalAmount', 'paidAmount', 'currencyCode', 'dueDate', 'paymentMethod', 'notes', 'verificationStatus', 'createdAt',
] as const;
const ITEM_FIELDS = [
  'id', 'productId', 'description', 'quantity', 'unit', 'unitPrice', 'discount', 'totalPrice', 'vatApplicable',
] as const;

const PAYMENT_FIELDS = [
  'id', 'branchId', 'invoiceId', 'customerId', 'method', 'amount', 'currencyCode', 'status', 'note', 'createdAt',
] as const;

function pick<T>(source: Record<string, unknown>, fields: readonly string[]): T {
  return Object.fromEntries(fields.map(f => [f, source[f] ?? null])) as T;
}

function toInvoice(raw: Record<string, unknown>): Invoice {
  const items = Array.isArray(raw.items) ? raw.items as Array<Record<string, unknown>> : [];
  return { ...pick<Omit<Invoice, 'items'>>(raw, INVOICE_FIELDS), items: items.map(i => pick<InvoiceItem>(i, ITEM_FIELDS)) };
}

export class Invoices {
  constructor(private readonly http: HttpClient) {}

  async list(query: { type?: string; status?: string; customerId?: string } = {}, options?: RequestOptions): Promise<{ invoices: Invoice[]; summary: { count: number; totalTurnoverAZN: number; totalPaidAZN: number; totalRemainingAZN: number } }> {
    const data = await this.http.data<{ invoices: Array<Record<string, unknown>>; summary: { count: number; totalTurnoverAZN: number; totalPaidAZN: number; totalRemainingAZN: number } }>('/invoices', { ...options, query });
    return { invoices: data.invoices.map(toInvoice), summary: data.summary };
  }

  async get(id: string, options?: RequestOptions): Promise<Invoice> {
    return toInvoice(await this.http.data(`/invoices/${segment(id)}`, { ...options }));
  }

  async create(input: InvoiceInput, options?: RequestOptions): Promise<CreatedInvoice> {
    const body = { ...input, idempotencyKey: input.idempotencyKey ?? randomUUID() };
    const created = await this.http.data<{ invoice: Record<string, unknown> }>('/invoices', { ...options, method: 'POST', body, safeToRetry: true });
    return pick<CreatedInvoice>(created.invoice, INVOICE_FIELDS);
  }
}

export class Payments {
  constructor(private readonly http: HttpClient) {}

  async create(input: { invoiceId: string; amount: number; method: PaymentMethod; cashRegisterId?: string; note?: string; idempotencyKey?: string }, options?: RequestOptions): Promise<Payment> {
    const body = { ...input, idempotencyKey: input.idempotencyKey ?? randomUUID() };
    return pick<Payment>(await this.http.data('/payments/process', { ...options, method: 'POST', body, safeToRetry: true }), PAYMENT_FIELDS);
  }

  lookup(invoiceNumber: string, options?: RequestOptions): Promise<{ id: string; invoiceNumber: string; type: string; status: string; totalAmount: number; paidAmount: number; remaining: number; customerName: string | null }> {
    return this.http.data('/payments/invoice-lookup', { ...options, query: { invoiceNumber } });
  }
}
