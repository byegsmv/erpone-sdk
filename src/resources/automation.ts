// Development | By Gsmv | Elgun Gasimov |
import { type HttpClient, type RequestOptions, segment } from '../http.js';

export type AutomationTrigger =
  | { trigger: 'MANUAL' }
  | { trigger: 'WEBHOOK'; triggerConfig?: { rotateSecret?: boolean } }
  | { trigger: 'SCHEDULE'; triggerConfig: { mode: 'interval' | 'daily' | 'weekly' | 'monthly'; everyMinutes?: number; everyHours?: number; time?: string; weekDays?: number[]; monthDay?: number; timezone?: string } }
  | { trigger: 'LOW_STOCK'; triggerConfig?: { threshold?: number; warehouseId?: string; branchId?: string } }
  | { trigger: 'OVERDUE_DEBT'; triggerConfig?: { daysOverdue?: number; minAmount?: number } }
  | { trigger: 'NEW_SALE' | 'PAYMENT_RECEIVED'; triggerConfig?: { minAmount?: number } }
  | { trigger: 'INVOICE_CREATED'; triggerConfig?: { minAmount?: number; type?: string } };

export interface AutomationStep {
  action: string;
  name?: string;
  config?: Record<string, unknown>;
  outputVar?: string;
  continueOnError?: boolean;
  retries?: number;
  timeoutMs?: number;
  enabled?: boolean;
}

export type AutomationPlanInput = AutomationTrigger & {
  name: string;
  description?: string;
  steps: AutomationStep[];
  status?: 'DRAFT' | 'ACTIVE' | 'PAUSED';
  allowWrites?: boolean;
  timezone?: string;
  maxRunsPerDay?: number | null;
  branchId?: string | null;
};

export interface AutomationPlan {
  id: string;
  name: string;
  description: string | null;
  trigger: AutomationTrigger['trigger'];
  triggerConfig: Record<string, unknown>;
  triggerSummary: string;
  steps: AutomationStep[];
  status: 'DRAFT' | 'ACTIVE' | 'PAUSED';
  allowWrites: boolean;
  timezone: string;
  maxRunsPerDay: number | null;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  nextRunAt: string | null;
  runCount: number;
  failureCount: number;
  running: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationRunResult {
  runId: string | null;
  planId: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'SKIPPED';
  dryRun: boolean;
  durationMs: number;
  steps: Array<{ index: number; action: string; title: string; status: 'OK' | 'FAILED' | 'SKIPPED' | 'SIMULATED'; message: string; durationMs: number; error?: string }>;
  error?: string;
}

export interface WebhookResult {
  ok: boolean;
  runId: string | null;
  status: string;
  steps: Array<{ index: number; title: string; status: string }>;
}

const SECRET = ['webhookSecret'] as const;

export class Automation {
  constructor(private readonly http: HttpClient) {}

  catalog(options?: RequestOptions): Promise<{ steps: Array<Record<string, unknown>>; triggers: Array<{ type: string }>; limits: { maxSteps: number }; canEnableWrites: boolean }> {
    return this.http.raw('/ai-engine/automation/catalog', { ...options });
  }

  async list(options?: RequestOptions): Promise<AutomationPlan[]> {
    return (await this.http.raw<{ plans: AutomationPlan[] }>('/ai-engine/automation', { ...options })).plans;
  }

  async get(id: string, options?: RequestOptions): Promise<AutomationPlan> {
    return (await this.http.raw<{ plan: AutomationPlan }>(`/ai-engine/automation/${segment(id)}`, { ...options })).plan;
  }

  create(input: AutomationPlanInput, options?: RequestOptions): Promise<{ plan: AutomationPlan; webhookSecret?: string }> {
    return this.http.raw('/ai-engine/automation', { ...options, method: 'POST', body: input, keep: SECRET });
  }

  update(id: string, input: Partial<AutomationPlanInput>, options?: RequestOptions): Promise<{ plan: AutomationPlan; webhookSecret?: string }> {
    return this.http.raw(`/ai-engine/automation/${segment(id)}`, { ...options, method: 'PATCH', body: input, keep: SECRET });
  }

  async delete(id: string, options?: RequestOptions): Promise<void> {
    await this.http.raw(`/ai-engine/automation/${segment(id)}`, { ...options, method: 'DELETE' });
  }

  async dryRun(id: string, options?: RequestOptions): Promise<AutomationRunResult> {
    return (await this.http.raw<{ result: AutomationRunResult }>(`/ai-engine/automation/${segment(id)}/test`, { timeoutMs: 130_000, ...options, method: 'POST', body: {} })).result;
  }

  async run(id: string, options?: RequestOptions): Promise<AutomationRunResult> {
    return (await this.http.raw<{ result: AutomationRunResult }>(`/ai-engine/automation/${segment(id)}/run`, { timeoutMs: 130_000, ...options, method: 'POST', body: {} })).result;
  }

  triggerWebhook(planId: string, secret: string, payload: Record<string, unknown> = {}, options?: RequestOptions): Promise<WebhookResult> {
    return this.http.raw(`/ai-engine/automation/webhook/${segment(planId)}`, {
      timeoutMs: 130_000, ...options, method: 'POST', body: payload, anonymous: true, headers: { 'x-automation-secret': secret },
    });
  }
}
