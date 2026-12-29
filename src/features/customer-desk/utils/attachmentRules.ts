import { translate } from '@/i18n';
import { AttachmentRequestError } from '../api/ticketResponse';
import type { CustomerTicketAttachmentPolicy } from '../types';

const DEFAULT_MAX_FILES = 5;

export const attachmentText = (locale: string, key: string, params?: Record<string, string | number>) =>
  translate(locale, `customerAttachments.${key}`, params);

export function formatBytes(locale: string, bytes: number) {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const formatted = new Intl.NumberFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
    maximumFractionDigits: unit === 0 || value >= 10 ? 0 : 1,
  }).format(value);
  return `${formatted} ${units[unit]}`;
}

export function extensionOf(name: string) {
  const index = name.lastIndexOf('.');
  return index >= 0 ? name.slice(index).toLowerCase() : '';
}

export function attachmentErrorText(locale: string, error: unknown, policy?: CustomerTicketAttachmentPolicy | null) {
  const code = error instanceof AttachmentRequestError ? error.code : typeof error === 'string' ? error : '';
  const params = {
    size: formatBytes(locale, policy?.maxFileBytes ?? 0),
    count: policy?.maxFilesPerMessage ?? DEFAULT_MAX_FILES,
    types: (policy?.allowedExtensions ?? []).join(', '),
  };
  const known = code && /^attachment_[a-z_]+$/.test(code) ? attachmentText(locale, `error_${code}`, params) : '';
  return known && !known.startsWith('customerAttachments.') ? known : attachmentText(locale, 'error_generic');
}

/** Why a picked file cannot be shared, as an error code; `attached` counts the files that are already accepted. */
export function attachmentRejection(
  file: Pick<File, 'name' | 'size'>,
  attached: number,
  policy: CustomerTicketAttachmentPolicy | null,
): string | undefined {
  if (attached >= (policy?.maxFilesPerMessage ?? DEFAULT_MAX_FILES)) return 'attachment_too_many';
  if (file.size <= 0) return 'attachment_empty';
  const allowed = (policy?.allowedExtensions ?? []).map(extension => extension.toLowerCase());
  if (allowed.length > 0 && !allowed.includes(extensionOf(file.name))) return 'attachment_type_not_allowed';
  if (!policy || file.size <= policy.maxFileBytes) return undefined;
  return policy.remainingStorageBytes != null && file.size > policy.remainingStorageBytes
    ? 'attachment_storage_full'
    : 'attachment_file_too_large';
}
