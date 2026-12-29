import type { CdnFile } from '../types';

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = 1024 * BYTES_PER_KB;

/** Some uploads arrive with a generic mime type, so Office files are also recognised by extension. */
function fileKind({ mimeType, originalName }: CdnFile): string {
  if (mimeType.startsWith('image/')) return 'IMG';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.includes('word') || originalName.endsWith('.docx')) return 'DOC';
  if (mimeType.includes('excel') || mimeType.includes('spreadsheet') || originalName.endsWith('.xlsx')) return 'XLS';
  return mimeType === 'text/plain' ? 'TXT' : 'FILE';
}

export function attachmentMeta(file: CdnFile) {
  const icon = fileKind(file);
  const extension = file.originalName.split('.').pop()?.toUpperCase();
  const fileTypeLabel = extension && /^[A-Z0-9]{1,6}$/.test(extension) ? extension : icon;
  const sizeLabel =
    file.fileSize >= BYTES_PER_MB
      ? `${(file.fileSize / BYTES_PER_MB).toFixed(1)} MB`
      : `${Math.round(file.fileSize / BYTES_PER_KB)} KB`;
  return { icon, fileTypeLabel, sizeLabel };
}
