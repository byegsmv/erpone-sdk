// Development | By Gsmv | Elgun Gasimov |
import { randomUUID } from 'node:crypto';
import { type HttpClient, type RequestOptions, segment } from '../http.js';
import type { PaymentMethod } from './sales.js';

export type OrderState = 'CREATED' | 'BLOCKED_STOCK' | 'STOCK_CHECKED' | 'INVOICED' | 'DELIVERED' | 'PAID' | 'COMPLETED';

export interface Order {
  id: string;
  branchId: string;
  orderNumber: string;
  state: OrderState;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  lines: Array<{ productId: string; sku: string; name: string; quantity: number; unitPrice: number; vatApplicable: boolean }>;
}

export interface OrderListItem {
  id: string;
  orderNumber: string;
  state: OrderState;
  paymentMethod: PaymentMethod;
  subtotal: number;
  vatAmount: number;
  totalAmount: number;
  blockedReason: string | null;
  createdAt: string;
  deliveredAt: string | null;
  paidAt: string | null;
  completedAt: string | null;
  lines: Array<{ productId: string; sku: string; name: string; quantity: number; unitPrice: number; lineTotal: number }>;
}

export interface StockShortage {
  productId: string;
  sku: string;
  name: string;
  required: number;
  available: number;
}

export interface OrderFlowResult {
  order: Order;
  flow: 'BLOCKED' | 'IN_PROGRESS' | 'COMPLETED' | null;
  shortages: StockShortage[];
}

export interface OrderInput {
  items: Array<{ productId: string; quantity: number }>;
  paymentMethod?: PaymentMethod;
  customerId?: string;
  autoRun?: boolean;
  idempotencyKey?: string;
}

export class Orders {
  constructor(private readonly http: HttpClient) {}

  list(query: { state?: OrderState; q?: string; take?: number } = {}, options?: RequestOptions): Promise<{ items: OrderListItem[]; counts: Record<OrderState, number>; orderCount: number; totalAmount: number }> {
    return this.http.data('/orders', { ...options, query });
  }

  get(id: string, options?: RequestOptions): Promise<{ order: Order; transitions: Array<{ fromState: OrderState | null; toState: OrderState; actor: string; note: string | null; createdAt: string }> }> {
    return this.http.data(`/orders/${segment(id)}`, { ...options });
  }

  create(input: OrderInput, options?: RequestOptions): Promise<OrderFlowResult> {
    const body = { autoRun: false, ...input, idempotencyKey: input.idempotencyKey ?? randomUUID() };
    return this.http.data('/orders', { ...options, method: 'POST', body, safeToRetry: true });
  }

  advance(id: string, options?: RequestOptions): Promise<OrderFlowResult> {
    return this.http.data(`/orders/${segment(id)}/advance`, { ...options, method: 'POST', body: {} });
  }
}
