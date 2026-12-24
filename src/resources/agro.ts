// Development | By Gsmv | Elgun Gasimov |
import { type HttpClient, type RequestOptions, segment } from '../http.js';

export type SubsidyStatus = 'PENDING' | 'ACTIVE' | 'EXHAUSTED' | 'CANCELLED';
export type SubsidySpendInput =
  | { kind: 'PURCHASE'; amount: number; invoiceId: string; poId?: string; note?: string }
  | { kind: 'PURCHASE'; amount: number; poId: string; invoiceId?: string; note?: string }
  | { kind: 'CASH_OUT' | 'LEASING' | 'REVERSAL'; amount: number; note?: string };

export interface SubsidyAct {
  id: string;
  ektisNumber: string;
  ektisDate: string;
  bankName: string | null;
  farmerName: string;
  farmerVoen: string | null;
  customerId: string | null;
  totalAmount: number;
  cashAmount: number;
  restrictedAmount: number;
  cashBalance: number;
  restrictedBalance: number;
  usedAmount: number;
  status: SubsidyStatus;
  pledgedTo: string | null;
  note: string | null;
  createdAt: string;
  spends?: Array<{ id: string; kind: SubsidySpendInput['kind']; amount: number; fromRestricted: boolean; cashAfter: number; restrictedAfter: number; invoiceId: string | null; note: string | null; createdAt: string }>;
}

export interface SubsidyInput {
  ektisNumber: string;
  ektisDate: string;
  farmerName: string;
  farmerVoen?: string;
  customerId?: string;
  bankName?: string;
  totalAmount: number;
  cashAmount?: number;
  restrictedAmount?: number;
  note?: string;
  activate?: boolean;
}

export class Subsidies {
  constructor(private readonly http: HttpClient) {}

  list(query: { status?: SubsidyStatus; customerId?: string } = {}, options?: RequestOptions): Promise<{ acts: SubsidyAct[]; summary: { actCount: number; totalCashBalance: number; totalRestrictedBalance: number; totalGranted: number } }> {
    return this.http.data('/subsidy', { ...options, query });
  }

  get(id: string, options?: RequestOptions): Promise<SubsidyAct> {
    return this.http.data(`/subsidy/${segment(id)}`, { ...options });
  }

  create(input: SubsidyInput, options?: RequestOptions): Promise<SubsidyAct> {
    return this.http.data('/subsidy', { ...options, method: 'POST', body: input });
  }

  import(rows: Array<Pick<SubsidyInput, 'ektisNumber' | 'ektisDate' | 'farmerName' | 'farmerVoen' | 'bankName' | 'totalAmount'>>, activate = true, options?: RequestOptions): Promise<{ created: number; skipped: number; results: Array<{ ektisNumber: string; status: 'CREATED' | 'SKIPPED' | 'ERROR'; id?: string }> }> {
    return this.http.data('/subsidy/import', { ...options, method: 'POST', body: { rows, activate } });
  }

  async spend(id: string, input: SubsidySpendInput, options?: RequestOptions): Promise<SubsidyAct> {
    return (await this.http.data<{ act: SubsidyAct }>(`/subsidy/${segment(id)}/spend`, { ...options, method: 'POST', body: input })).act;
  }
}

export interface DepositAct {
  id: string;
  actNumber: string;
  direction: 'GIVE' | 'RETURN';
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  actDate: string;
  region: string | null;
  giverCompany: string | null;
  giverName: string | null;
  receiverCompany: string | null;
  receiverName: string | null;
  rows: Array<{ name: string; amount: number }>;
  totalAmount: number;
  note: string | null;
  accountId: string | null;
  giverConfirmedAt: string | null;
  receiverConfirmedAt: string | null;
}

export interface DepositActInput {
  direction?: 'GIVE' | 'RETURN';
  actDate?: string;
  region?: string;
  giverCompany?: string;
  giverName?: string;
  giverPhone?: string;
  receiverCompany?: string;
  receiverName?: string;
  receiverPhone?: string;
  rows: Array<{ name: string; amount: number }>;
  note?: string;
  accountId?: string;
  branchId?: string;
  postToAccount?: boolean;
}

export class DepositActs {
  constructor(private readonly http: HttpClient) {}

  list(query: { status?: DepositAct['status']; direction?: DepositAct['direction']; q?: string; from?: string; to?: string } = {}, options?: RequestOptions): Promise<{ acts: DepositAct[]; totals: { count: number; amount: number; confirmed: number; pending: number; give: number; return: number } }> {
    return this.http.raw('/deposit-acts', { ...options, query });
  }

  get(id: string, options?: RequestOptions): Promise<DepositAct> {
    return this.http.raw(`/deposit-acts/${segment(id)}`, { ...options });
  }

  create(input: DepositActInput, options?: RequestOptions): Promise<DepositAct> {
    return this.http.raw('/deposit-acts', { ...options, method: 'POST', body: input });
  }

  confirm(id: string, side: 'GIVER' | 'RECEIVER', options?: RequestOptions): Promise<{ act: DepositAct; warning?: string }> {
    return this.http.raw(`/deposit-acts/${segment(id)}/confirm`, { ...options, method: 'POST', body: { side } });
  }

  cancel(id: string, options?: RequestOptions): Promise<DepositAct> {
    return this.http.raw(`/deposit-acts/${segment(id)}/cancel`, { ...options, method: 'POST', body: {} });
  }
}
