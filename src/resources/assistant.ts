// Development | By Gsmv | Elgun Gasimov |
import { type HttpClient, type RequestOptions, segment } from '../http.js';

export interface AssistantPlanStep {
  index: number;
  summary: string;
  status: 'pending' | 'awaiting' | 'running' | 'done' | 'error' | 'cancelled';
  error?: string;
  result?: unknown;
}

export interface AssistantPlan {
  id: string;
  title: string;
  mode: 'manual' | 'auto';
  state: 'awaiting' | 'running' | 'failed' | 'completed' | 'cancelled';
  current: number | null;
  steps: AssistantPlanStep[];
  needsContinue?: boolean;
  summary?: string;
  expiresAt: string;
}

export interface AssistantReply {
  message: string;
  kind?: string;
  requiresConfirmation: boolean;
  plan?: AssistantPlan;
  executed: Array<{ data?: unknown }>;
  degraded?: boolean;
  retryable?: boolean;
}

export interface AssistantTurn {
  role: 'user' | 'assistant';
  content: string;
}

export class Assistant {
  constructor(private readonly http: HttpClient) {}

  ask(message: string, history: AssistantTurn[] = [], options?: RequestOptions): Promise<AssistantReply> {
    return this.#chat(message, history, false, options);
  }

  propose(message: string, history: AssistantTurn[] = [], options?: RequestOptions): Promise<AssistantReply> {
    return this.#chat(message, history, true, options);
  }

  plan(id: string, options?: RequestOptions): Promise<AssistantPlan> {
    return this.http.data(`/ai-engine/plan/${segment(id)}`, { ...options });
  }

  approveStep(planId: string, stepIndex: number, options?: RequestOptions): Promise<{ plan: AssistantPlan; message: string }> {
    return this.#act(planId, { action: 'approve', stepIndex }, options);
  }

  continuePlan(planId: string, options?: RequestOptions): Promise<{ plan: AssistantPlan; message: string }> {
    return this.#act(planId, { action: 'continue' }, options);
  }

  cancelPlan(planId: string, options?: RequestOptions): Promise<{ plan: AssistantPlan; message: string }> {
    return this.#act(planId, { action: 'cancel' }, options);
  }

  #chat(message: string, history: AssistantTurn[], allowWrite: boolean, options?: RequestOptions): Promise<AssistantReply> {
    return this.http.data('/ai-engine/chat', {
      timeoutMs: 120_000, ...options, method: 'POST', body: { message, history, allowWrite, autoMode: false },
    });
  }

  #act(planId: string, body: object, options?: RequestOptions): Promise<{ plan: AssistantPlan; message: string }> {
    return this.http.data(`/ai-engine/plan/${segment(planId)}/action`, { timeoutMs: 120_000, ...options, method: 'POST', body });
  }
}
