import type { CustomerTicketAttachmentPolicy } from '../../types';
import { attachmentRejection } from '../attachmentRules';

const policy: CustomerTicketAttachmentPolicy = {
  maxFileBytes: 1000,
  remainingStorageBytes: 5000,
  maxFilesPerMessage: 2,
  allowedExtensions: ['.PDF', '.png'],
};

test.each<
  [string, { name: string; size: number }, number, Partial<CustomerTicketAttachmentPolicy>, string | undefined]
>([
  ['an allowed file', { name: 'a.pdf', size: 1000 }, 1, {}, undefined],
  ['one file too many', { name: 'a.pdf', size: 1 }, 2, {}, 'attachment_too_many'],
  ['an empty file', { name: 'a.pdf', size: 0 }, 0, {}, 'attachment_empty'],
  ['another type', { name: 'a.exe', size: 1 }, 0, {}, 'attachment_type_not_allowed'],
  ['a file without extension', { name: 'pdf', size: 1 }, 0, {}, 'attachment_type_not_allowed'],
  ['a large file', { name: 'a.pdf', size: 1001 }, 0, {}, 'attachment_file_too_large'],
  ['a file over the plan', { name: 'a.pdf', size: 1001 }, 0, { remainingStorageBytes: 10 }, 'attachment_storage_full'],
])('%s', (_name, file, attached, patch, code) => {
  expect(attachmentRejection(file, attached, { ...policy, ...patch })).toBe(code);
});

test('without a policy only the default limit and empty files are checked', () => {
  expect(attachmentRejection({ name: 'a.exe', size: 9_999_999 }, 4, null)).toBeUndefined();
  expect(attachmentRejection({ name: 'a.exe', size: 1 }, 5, null)).toBe('attachment_too_many');
});
