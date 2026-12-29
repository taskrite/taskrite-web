import type { CdnFile } from '../../types';
import { attachmentMeta } from '../attachmentMeta';

const file = (originalName: string, mimeType: string, fileSize = 2048) =>
  ({ id: 1, originalName, mimeType, fileSize }) as CdnFile;

test.each([
  ['photo.png', 'image/png', 'IMG', 'PNG'],
  ['invoice.pdf', 'application/pdf', 'PDF', 'PDF'],
  ['offer.docx', 'application/octet-stream', 'DOC', 'DOCX'],
  ['list.xlsx', 'application/octet-stream', 'XLS', 'XLSX'],
  ['notes.txt', 'text/plain', 'TXT', 'TXT'],
  ['archive.verylongext', 'application/zip', 'FILE', 'FILE'],
])('%s is shown as %s', (name, mimeType, icon, label) => {
  expect(attachmentMeta(file(name, mimeType))).toMatchObject({ icon, fileTypeLabel: label });
});

test('sizes switch from KB to MB at one megabyte', () => {
  expect(attachmentMeta(file('a.txt', 'text/plain', 1024 * 1024 - 1)).sizeLabel).toBe('1024 KB');
  expect(attachmentMeta(file('a.txt', 'text/plain', 1024 * 1024)).sizeLabel).toBe('1.0 MB');
});
