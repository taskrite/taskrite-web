import type { ProductAuditLogDetail } from '../types';

const isSensitive = (key: string) =>
  /token|password|passphrase|secret|authorization|cookie|apikey|privatekey|credential/i.test(
    key.replace(/[^a-z]/gi, ''),
  );

function redactText(value: string): string {
  return value
    .replace(/\b(?:glpat|ghp|gho)[_-][\w-]+\b/g, '[redacted]')
    .replace(/\bBearer\s+[\w.+/=-]+/gi, 'Bearer [redacted]')
    .replace(/(https?:\/\/)[^\s/@]+@/gi, '$1[redacted]@');
}

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue);
  if (typeof value === 'string') return redactText(value);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, isSensitive(key) ? '[redacted]' : redactValue(item)]),
  );
}

export function redactAuditDetail(detail: ProductAuditLogDetail): ProductAuditLogDetail {
  return redactValue(detail) as ProductAuditLogDetail;
}
