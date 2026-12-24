// Development | By Gsmv | Elgun Gasimov |
import type { HttpClient, RequestOptions } from '../http.js';

export interface SalesForecast {
  history: Array<{ year: number; month: number; value: number }>;
  forecast: {
    method: 'NONE' | 'MOVING_AVERAGE' | 'MOVING_AVERAGE_SEASONAL';
    window: number;
    seasonalityApplied: boolean;
    points: Array<{ year: number; month: number; forecast: number }>;
  };
  truncated: boolean;
}

export interface StockOutItem {
  productId: string;
  name: string;
  status: 'OUT_OF_STOCK' | 'NO_SALES' | 'CRITICAL' | 'WARNING' | 'OK';
  onHand: number;
  dailyRate: number;
  daysLeft: number | null;
  runOutDate: string | null;
  message: string;
}

export interface CustomerRisk {
  customerId: string;
  name: string;
  score: number | null;
  level: 'NO_DATA' | 'LOW' | 'MEDIUM' | 'HIGH';
  features: { avgDelayDays: number; overdueRatio: number; daysSinceLastPayment: number | null; invoiceCount: number };
}

export interface MarginRow {
  key: string;
  label: string;
  revenue: number;
  cost: number;
  margin: number;
  marginPct: number | null;
  quantity: number;
}

export interface ExecutiveSummary {
  generatedAt: string;
  kpis: {
    revenueThisMonth: number;
    revenuePrevMonth: number;
    revenueChangePct: number | null;
    grossMarginPctThisMonth: number | null;
    collectedLast30Days: number;
    openReceivables: number;
    overdueReceivables: number;
    forecastNextMonth: { value: number; method: string };
    criticalStockCount: number;
    highRiskCustomerCount: number;
  };
  marginByCategory: MarginRow[];
  stockAlerts: StockOutItem[];
  highRiskCustomers: Array<{ customerId: string; name: string; score: number | null }>;
  truncated: boolean;
}

export class Analytics {
  constructor(private readonly http: HttpClient) {}

  salesForecast(query: { history?: number; horizon?: number } = {}, options?: RequestOptions): Promise<SalesForecast> {
    return this.http.data('/analytics/forecast/sales', { ...options, query });
  }

  stockOut(query: { productId?: string; limit?: number } = {}, options?: RequestOptions): Promise<{ generatedAt: string; salesWindowDays: number; items: StockOutItem[]; truncated: boolean }> {
    return this.http.data('/analytics/forecast/stock-out', { ...options, query });
  }

  customerRisk(query: { customerId?: string; minScore?: number; limit?: number } = {}, options?: RequestOptions): Promise<{ generatedAt: string; items: CustomerRisk[] }> {
    return this.http.data('/analytics/customers/risk', { ...options, query });
  }

  margin(query: { from?: string; to?: string; groupBy?: 'product' | 'category' | 'branch'; limit?: number } = {}, options?: RequestOptions): Promise<{ from: string; to: string; groupBy: string; rows: MarginRow[]; totals: Omit<MarginRow, 'key' | 'label'>; truncated: boolean }> {
    return this.http.data('/analytics/margin', { ...options, query });
  }

  executive(options?: RequestOptions): Promise<ExecutiveSummary> {
    return this.http.data('/analytics/executive', { ...options });
  }
}
