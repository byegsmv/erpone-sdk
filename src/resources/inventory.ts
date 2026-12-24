// Development | By Gsmv | Elgun Gasimov |
import { randomUUID } from 'node:crypto';
import { type HttpClient, type RequestOptions } from '../http.js';

export interface StockItem {
  id: string;
  productId: string;
  warehouseId: string;
  warehouseName: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  sellingPrice: number;
  barcode?: string;
  batchNumber?: string;
  expiryDate?: string;
  status: 'CRITICAL' | 'LOW' | 'WARNING' | 'OPTIMAL';
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  sellingPrice: number | null;
  barcode: string | null;
  minThreshold: number;
}

export interface Warehouse {
  id: string;
  branchId: string;
  name: string;
  code: string;
  location: string | null;
}

export interface TransferInput {
  originWarehouseId: string;
  destWarehouseId: string;
  productId: string;
  quantity: number;
  notes?: string;
  idempotencyKey?: string;
}

export type TransferResult =
  | { approvalRequired: false; transferred: number; duplicate: boolean; idempotencyKey: string; originWarehouse: string; destWarehouse: string }
  | { approvalRequired: true; approvalId: string; code: string };

export interface CountLine {
  clientLineId: string;
  productId: string;
  countedQuantity: number;
  systemQuantityAtCount: number;
}

export interface CountResult {
  applied: number;
  duplicates: number;
  errors: number;
  conflicts: number;
  results: Array<{ clientLineId: string; productId: string; status: 'APPLIED' | 'DUPLICATE' | 'ERROR'; delta?: number; conflict?: boolean; error?: string }>;
}

export class Inventory {
  constructor(private readonly http: HttpClient) {}

  stock(options?: RequestOptions): Promise<{ items: StockItem[]; warehouses: Array<{ id: string; name: string; code: string }>; summary: { totalItems: number; lowStockCount: number; totalValue: number; totalSalesValue: number } }> {
    return this.http.data('/inventory', { ...options });
  }

  products(options?: RequestOptions): Promise<Product[]> {
    return this.http.data('/inventory/products', { ...options });
  }

  createProduct(input: { name: string; sku?: string; category?: string; unit?: string; purchasePrice?: number; sellingPrice?: number; minThreshold?: number; barcode?: string; openingQuantity?: number; warehouseId?: string }, options?: RequestOptions): Promise<Product> {
    return this.http.data('/inventory/products', { ...options, method: 'POST', body: input });
  }

  warehouses(options?: RequestOptions): Promise<Warehouse[]> {
    return this.http.data('/inventory/warehouses', { ...options });
  }

  async transfer(input: TransferInput, options?: RequestOptions): Promise<TransferResult> {
    const body = { ...input, idempotencyKey: input.idempotencyKey ?? randomUUID() };
    const res = await this.http.raw<{ approvalRequired?: boolean; data: object }>('/inventory/transfer', { ...options, method: 'POST', body });
    return { ...res.data, approvalRequired: res.approvalRequired === true } as TransferResult;
  }

  submitCount(warehouseId: string, lines: CountLine[], options?: RequestOptions): Promise<CountResult> {
    return this.http.data('/inventory/stock-counts', { ...options, method: 'POST', body: { warehouseId, lines }, safeToRetry: true });
  }
}
