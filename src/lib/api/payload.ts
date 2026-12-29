// Typed readers for loosely shaped server payloads (SignalR events, legacy endpoints) that may arrive in
// PascalCase or camelCase. They replace `any` + `raw?.X ?? raw?.x` chains: callers name the accepted keys
// in priority order and get a value of a known type back. null/undefined count as "missing", like `??`.

export function field(source: unknown, ...keys: string[]): unknown {
  if (source === null || typeof source !== 'object') return undefined;
  const record = source as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

/** String value of the first present key, or `fallback`. */
export function text(source: unknown, keys: string[], fallback = ''): string {
  const value = field(source, ...keys);
  return value === undefined ? fallback : String(value);
}

/** String value of the first present key, or null. */
export function textOrNull(source: unknown, ...keys: string[]): string | null {
  const value = field(source, ...keys);
  return value === undefined ? null : String(value);
}

/** Numeric value of the first present key; 0 when missing or not a number. */
export function int(source: unknown, ...keys: string[]): number {
  const value = Number(field(source, ...keys) ?? 0);
  return Number.isFinite(value) ? value : 0;
}

/** Numeric value or null when missing or not a number. */
export function intOrNull(source: unknown, ...keys: string[]): number | null {
  const raw = field(source, ...keys);
  if (raw === undefined) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function flag(source: unknown, ...keys: string[]): boolean {
  return Boolean(field(source, ...keys) ?? false);
}

export function list(source: unknown, ...keys: string[]): unknown[] {
  const value = field(source, ...keys);
  return Array.isArray(value) ? value : [];
}

/**
 * A payload that may spell each field of T in camelCase or PascalCase (legacy endpoints and SignalR events),
 * e.g. `EitherCase<{ id: number }>` accepts `{ id }` and `{ Id }`. Every field is optional, as on the wire.
 */
export type EitherCase<T> = { [K in keyof T]?: T[K] } & { [K in keyof T as Capitalize<K & string>]?: T[K] };
