import { translate } from '@/i18n';

/**
 * "Too many attempts" texts produced here are remembered so forms can tell them apart from field problems:
 * a rate limit is not the person's input being wrong, so fields are not painted red for it.
 */
const produced = new Set<string>();

/** Seconds from the Retry-After header (a number or a date); undefined when it is missing or unreadable. */
function retryAfterHeaderSeconds(headers: Response['headers'] | undefined): number | undefined {
  const header = headers?.get?.('Retry-After');
  if (!header) return undefined;
  if (/^\d+$/.test(header)) return Number(header);
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, Math.ceil((date - Date.now()) / 1000)) : undefined;
}

/** Seconds to wait, from the Retry-After header or the server message ("… 120 saniye …", "… 120 seconds …"). */
export function rateLimitSeconds(response: Pick<Response, 'status' | 'headers'>, message: unknown): number {
  if (response.status !== 429) return 0;
  const fromHeader = retryAfterHeaderSeconds(response.headers);
  if (fromHeader !== undefined) return fromHeader;
  const seconds = typeof message === 'string' ? /(\d+)\s*(?:saniye|seconds?)\b/i.exec(message)?.[1] : undefined;
  return seconds ? Number(seconds) : 0;
}

/** Like `rateLimitSeconds`, for locking the "send again" button: English texts count only in the API's exact wording. */
export function retryAfterSeconds(response: Pick<Response, 'status' | 'headers'>, message: unknown): number {
  if (response.status !== 429) return 0;
  const fromHeader = retryAfterHeaderSeconds(response.headers);
  if (fromHeader !== undefined) return fromHeader;
  if (typeof message !== 'string') return 0;
  const seconds = (/^Too many [^.]+\. Retry (?:after|in) (\d+) seconds\.$/i.exec(message) ??
    /(\d+)\s*saniye\b/i.exec(message))?.[1];
  return seconds ? Number(seconds) : 0;
}

function waitText(locale: string, seconds: number) {
  if (seconds >= 60) {
    const minutes = Math.ceil(seconds / 60);
    return translate(locale, 'ui.authRateLimit.minutes', { count: minutes });
  }
  return translate(locale, 'ui.authRateLimit.seconds', { count: Math.max(1, seconds) });
}

/** "Too many attempts. Try again in 2 minutes." — without a known wait time, the generic text. */
export function rateLimitMessage(locale: string, seconds: number): string {
  const text =
    seconds > 0
      ? translate(locale, 'ui.authRateLimit.withWait', { wait: waitText(locale, seconds) })
      : translate(locale, 'ui.authRateLimit.generic');
  produced.add(text);
  return text;
}

function isRateLimitMessage(message: unknown): boolean {
  return typeof message === 'string' && produced.has(message);
}

/** True when an error belongs to the fields (wrong input), false for rate limits and empty errors. */
export function isFieldError(message: unknown): boolean {
  return Boolean(message) && !isRateLimitMessage(message);
}
