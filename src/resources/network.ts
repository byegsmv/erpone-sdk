// Development | By Gsmv | Elgun Gasimov |
import { type HttpClient, type RequestOptions, segment } from '../http.js';

export interface Store {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  debt: number;
  stockQty: number;
  stockValue: number;
  lastShipmentDate: string | null;
}

export interface Shipment {
  id: string;
  number: string;
  storeId: string;
  storeName: string;
  status: string;
  total: number;
  paid: number;
  debt: number;
  itemCount: number;
  date: string;
}

export interface NetworkLine {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface NetworkDocument {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: number;
}

const summary = (d: NetworkDocument): NetworkDocument =>
  ({ id: d.id, invoiceNumber: d.invoiceNumber, status: d.status, totalAmount: d.totalAmount });

export class StoreNetwork {
  constructor(private readonly http: HttpClient) {}

  stores(search?: string, options?: RequestOptions): Promise<Store[]> {
    return this.http.data('/network/stores', { ...options, query: { search } });
  }

  shipments(query: { store?: string; status?: string; from?: string; to?: string; limit?: number } = {}, options?: RequestOptions): Promise<Shipment[]> {
    return this.http.data('/network/shipments', { ...options, query });
  }

  async ship(input: { storeBranchId: string; warehouseId?: string; dueDate?: string; notes?: string; items: NetworkLine[] }, options?: RequestOptions): Promise<NetworkDocument> {
    return summary(await this.http.data('/network/shipments', { ...options, method: 'POST', body: input }));
  }

  async acceptShipment(id: string, options?: RequestOptions): Promise<NetworkDocument> {
    return summary(await this.http.data(`/network/shipments/${segment(id)}/accept`, { ...options, method: 'POST', body: {} }));
  }

  async returnGoods(input: { originalInvoiceId: string; items: NetworkLine[]; note?: string }, options?: RequestOptions): Promise<NetworkDocument> {
    return summary(await this.http.data('/network/returns', { ...options, method: 'POST', body: input }));
  }

  stock(query: { store?: string; search?: string } = {}, options?: RequestOptions): Promise<Array<{ branchId: string; storeName: string; productId: string; productName: string; sku: string | null; unit: string | null; quantity: number; value: number }>> {
    return this.http.data('/network/store-stock', { ...options, query });
  }

  sales(query: { from?: string; to?: string } = {}, options?: RequestOptions): Promise<Array<{ branchId: string; storeName: string; salesCount: number; salesTotal: number; paidTotal: number; returnTotal: number; cashTotal: number }>> {
    return this.http.data('/network/store-sales', { ...options, query });
  }
}
