import { FollowupApiError } from '../api/deliveryControlApi';

const UUID_GROUP_ENDS = [8, 12, 16, 20];

/** A random (version 4) UUID. `crypto.randomUUID` is missing outside secure contexts, `getRandomValues` is not. */
export function createOperationId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return [0, ...UUID_GROUP_ENDS].map((start, index) => hex.slice(start, UUID_GROUP_ENDS[index])).join('-');
}

const ERROR_KEYS: Record<string, string> = {
  recipient_unavailable: 'recipientUnavailable',
  update_already_requested: 'updateAlreadyRequested',
  work_or_recipient_changed: 'requestWorkChanged',
  followup_not_pending: 'requestAlreadyClosed',
  followup_not_found: 'requestAccessChanged',
  delivery_access_denied: 'requestAccessChanged',
};
const TOO_MANY_REQUESTS = 429;

/** The text that explains why a follow-up action failed. */
export function followupErrorKey(error: unknown): string {
  if (!(error instanceof FollowupApiError)) return 'deliveryWorkspace.followupError';
  if (error.status === TOO_MANY_REQUESTS) return 'deliveryWorkspace.followupCooldown';
  return `deliveryWorkspace.${ERROR_KEYS[error.code] || 'followupError'}`;
}
