// Development | By Gsmv | Elgun Gasimov |
export class ErponeError extends Error {
  override name = 'ErponeError';
}

export class ErponeConfigError extends ErponeError {
  override name = 'ErponeConfigError';
}

export class ErponeConnectionError extends ErponeError {
  override name = 'ErponeConnectionError';
  constructor(message: string, readonly timedOut: boolean) {
    super(message);
  }
}

export class ErponeApiError extends ErponeError {
  override name = 'ErponeApiError';
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }

  get isAuth(): boolean { return this.status === 401; }
  get isForbidden(): boolean { return this.status === 403; }
  get isNotFound(): boolean { return this.status === 404; }
  get isConflict(): boolean { return this.status === 409; }
  get isRateLimited(): boolean { return this.status === 429; }
}

export function toApiError(status: number, body: unknown, retryAfterSeconds?: number): ErponeApiError {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const nested = (b.error && typeof b.error === 'object' ? b.error : {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' && v ? v.slice(0, 500) : undefined);
  const code = text(nested.code) ?? text(b.code) ?? `HTTP_${status}`;
  const message = status >= 500
    ? 'Erpone service error'
    : text(nested.message) ?? text(b.error) ?? text(b.message) ?? `Request failed with status ${status}`;
  return new ErponeApiError(message, status, code, retryAfterSeconds);
}
