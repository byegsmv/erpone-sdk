// Development | By Gsmv | Elgun Gasimov |
const SENSITIVE = /password|passwd|secret|token|credential|private_?key|api_?key|certs?$/i;
const ONE_TIME_CODE = /^otp(?![a-z])|_otp|Otp(?![a-z])/;

export function sanitize<T>(value: T, keep: readonly string[] = []): T {
  if (Array.isArray(value)) return value.map(v => sanitize(v, keep)) as T;
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    if (key === '__proto__') continue;
    if ((SENSITIVE.test(key) || ONE_TIME_CODE.test(key)) && !keep.includes(key)) continue;
    out[key] = sanitize(v, keep);
  }
  return out as T;
}
