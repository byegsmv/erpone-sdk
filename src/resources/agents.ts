// Development | By Gsmv | Elgun Gasimov |
import { type HttpClient, type RequestOptions, segment } from '../http.js';

export type AgentType = 'STOCK' | 'FINANCE' | 'SALES' | 'PRICING';
export type ProposalStatus = 'pending' | 'approved' | 'rejected';

export interface Agent {
  id: string;
  name: string;
  type: AgentType | (string & {});
  enabled: boolean;
  lastRunAt: string | null;
  lastStatus: string | null;
}

export interface AgentRun {
  id: string;
  agentId: string;
  agentType: string | null;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  output: unknown;
  error: string | null;
  attempt: number;
}

export interface AgentProposal {
  id: string;
  agentId: string | null;
  agentRunId: string;
  type: 'PURCHASE_ORDER' | 'CUSTOMER_REMINDER' | 'PRICE_CHANGE' | (string & {});
  payload: Record<string, unknown>;
  status: ProposalStatus;
  decidedAt: string | null;
  createdAt: string;
}

export class Agents {
  constructor(private readonly http: HttpClient) {}

  list(options?: RequestOptions): Promise<Agent[]> {
    return this.http.data('/agents', { ...options });
  }

  setEnabled(id: string, enabled: boolean, options?: RequestOptions): Promise<Agent> {
    return this.http.data(`/agents/${segment(id)}`, { ...options, method: 'PATCH', body: { enabled } });
  }

  run(id: string, idempotencyKey?: string, options?: RequestOptions): Promise<AgentRun> {
    return this.http.data(`/agents/${segment(id)}/run`, { ...options, method: 'POST', body: { idempotencyKey } });
  }

  runs(query: { agentType?: AgentType; status?: string; limit?: number } = {}, options?: RequestOptions): Promise<AgentRun[]> {
    return this.http.data('/agents/runs', { ...options, query });
  }

  proposals(status: ProposalStatus = 'pending', options?: RequestOptions): Promise<AgentProposal[]> {
    return this.http.data('/agents/proposals', { ...options, query: { status } });
  }

  approve(proposalId: string, options?: RequestOptions): Promise<AgentProposal> {
    return this.http.data(`/agents/proposals/${segment(proposalId)}/approve`, { ...options, method: 'POST', body: { mode: 'once' } });
  }

  reject(proposalId: string, options?: RequestOptions): Promise<AgentProposal> {
    return this.http.data(`/agents/proposals/${segment(proposalId)}/reject`, { ...options, method: 'POST', body: {} });
  }
}
