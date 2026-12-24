// Development | By Gsmv | Elgun Gasimov |
import { ErponeConfigError, ErponeConnectionError, toApiError } from './errors.js';
import { sanitize } from './sanitize.js';

export interface ErponeOptions {
  apiKey?: string;
  baseUrl?: string;
  allowCustomHost?: boolean;
  timeoutMs?: number;
  maxRetries?: number;
  fetch?: typeof fetch;
}

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export type Query = Record<string, string | number | boolean | undefined | null>;

export interface InternalRequest extends RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: object;
  body?: unknown;
  safeToRetry?: boolean;
  anonymous?: boolean;
  headers?: Record<string, string>;
  keep?: readonly string[];
}

const DEFAULT_BASE_URL = 'https://erpone.az';
const RETRY_STATUSES = new Set([408, 429, 502, 503, 504]);
const MAX_RETRY_WAIT_MS = 60_000;

export function segment(value: string): string {
  const v = String(value ?? '').trim();
  if (!v || v === '.' || v === '..') throw new ErponeConfigError('Invalid identifier');
  return encodeURIComponent(v);
}

function resolveBaseUrl(raw: string, allowCustomHost: boolean): string {
  let url: URL;
  try { url = new URL(raw); } catch { throw new ErponeConfigError('baseUrl is not a valid URL'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password) throw new ErponeConfigError('baseUrl must not contain credentials');
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new ErponeConfigError('baseUrl must use HTTPS');
  }
  const official = url.hostname === 'erpone.az' || url.hostname.endsWith('.erpone.az');
  if (!official && !local && !allowCustomHost) {
    throw new ErponeConfigError('baseUrl is not an Erpone host; set allowCustomHost for self-hosted installations');
  }
  return url.origin;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const onAbort = () => { clearTimeout(timer); reject(signal!.reason); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function retryAfter(res: Response): number | undefined {
  const raw = res.headers.get('retry-after');
  if (!raw) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const at = Date.parse(raw);
  return Number.isNaN(at) ? undefined : Math.max(0, Math.ceil((at - Date.now()) / 1000));
}

export class HttpClient {
  readonly #apiKey: string | undefined;
  readonly #baseUrl: string;
  readonly #timeoutMs: number;
  readonly #maxRetries: number;
  readonly #fetch: typeof fetch;

  constructor(options: ErponeOptions) {
    if ('window' in globalThis && 'document' in globalThis) {
      throw new ErponeConfigError('@erpone/sdk is server-side only; an API key must never reach a browser');
    }
    this.#apiKey = options.apiKey?.trim() || undefined;
    this.#baseUrl = resolveBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL, options.allowCustomHost === true);
    this.#timeoutMs = options.timeoutMs ?? 30_000;
    this.#maxRetries = Math.max(0, Math.trunc(options.maxRetries ?? 2));
    this.#fetch = options.fetch ?? globalThis.fetch;
  }

  async data<T>(path: string, req: InternalRequest = {}): Promise<T> {
    const body = await this.raw<{ data: T }>(path, req);
    return body.data;
  }

  async raw<T>(path: string, req: InternalRequest = {}): Promise<T> {
    const res = await this.#send(path, req);
    if (!(res.headers.get('content-type') ?? '').includes('application/json')) {
      void res.body?.cancel().catch(() => undefined);
      throw toApiError(502, { code: 'UNEXPECTED_RESPONSE' });
    }
    return sanitize(await this.#read(() => res.json()) as T, req.keep);
  }

  async bytes(path: string, req: InternalRequest = {}): Promise<Uint8Array> {
    const res = await this.#send(path, req);
    return new Uint8Array(await this.#read(() => res.arrayBuffer()));
  }

  async #read<T>(read: () => Promise<T>): Promise<T> {
    try { return await read(); } catch { throw new ErponeConnectionError('Response could not be read', false); }
  }

  async #send(path: string, req: InternalRequest): Promise<Response> {
    const method = req.method ?? 'GET';
    if (!req.anonymous && !this.#apiKey) throw new ErponeConfigError('apiKey is required for this operation');

    const url = new URL(`/api${path}`, this.#baseUrl);
    for (const [k, v] of Object.entries(req.query ?? {})) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const headers: Record<string, string> = { accept: 'application/json', 'x-erp-client': 'web', ...req.headers };
    if (!req.anonymous) headers['x-api-key'] = this.#apiKey!;
    if (req.body !== undefined) headers['content-type'] = 'application/json';
    const body = req.body === undefined ? null : JSON.stringify(req.body);

    const attempts = method === 'GET' || req.safeToRetry ? this.#maxRetries + 1 : 1;
    for (let attempt = 1; ; attempt++) {
      const timeout = AbortSignal.timeout(req.timeoutMs ?? this.#timeoutMs);
      const signal = req.signal ? AbortSignal.any([req.signal, timeout]) : timeout;
      const backoff = Math.min(8_000, 400 * 2 ** (attempt - 1)) * (0.5 + Math.random() / 2);
      let res: Response;
      try {
        res = await this.#fetch(url, { method, headers, body, signal, redirect: 'error' });
      } catch {
        if (req.signal?.aborted) throw req.signal.reason;
        if (attempt < attempts) { await wait(backoff, req.signal); continue; }
        throw new ErponeConnectionError(timeout.aborted ? 'Request timed out' : 'Connection failed', timeout.aborted);
      }
      if (res.ok) return res;

      const seconds = retryAfter(res);
      const pause = seconds === undefined ? backoff : seconds * 1000;
      if (attempt < attempts && RETRY_STATUSES.has(res.status) && pause <= MAX_RETRY_WAIT_MS) {
        void res.body?.cancel().catch(() => undefined);
        await wait(pause, req.signal);
        continue;
      }
      throw toApiError(res.status, await res.json().catch(() => null), seconds);
    }
  }
}
