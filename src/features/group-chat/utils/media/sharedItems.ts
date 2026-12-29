import { foldCase } from '@/lib/format/localeFormatting';

export type FileBadge = { type: 'pdf' | 'sheet' | 'doc' | 'slides' | 'archive' | 'file'; label: string };

/** Short coloured badge per document family; the extension is the fallback label. */
export function fileBadge(mimeType: string | undefined, fileName: string): FileBadge {
  const extension = (fileName.split('.').pop() ?? '').toLowerCase();
  const mime = (mimeType ?? '').toLowerCase();
  if (extension === 'pdf' || mime.includes('pdf')) return { type: 'pdf', label: 'PDF' };
  if (['xls', 'xlsx', 'csv', 'ods'].includes(extension) || mime.includes('spreadsheet') || mime.includes('excel'))
    return { type: 'sheet', label: extension === 'csv' ? 'CSV' : 'XLS' };
  if (['doc', 'docx', 'odt', 'rtf', 'txt', 'md'].includes(extension) || mime.includes('word'))
    return { type: 'doc', label: extension === 'txt' || extension === 'md' ? 'TXT' : 'DOC' };
  if (['ppt', 'pptx', 'odp', 'key'].includes(extension) || mime.includes('presentation'))
    return { type: 'slides', label: 'PPT' };
  if (['zip', 'rar', '7z', 'gz', 'tar'].includes(extension)) return { type: 'archive', label: 'ZIP' };
  return { type: 'file', label: (extension || 'file').slice(0, 4).toUpperCase() };
}

/** Host (without "www.") and path of a link; text that is not a URL counts as the host. */
export function linkParts(url: string): { host: string; path: string } {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.host.replace(/^www\./, ''),
      path: `${parsed.pathname}${parsed.search}`.replace(/\/$/, ''),
    };
  } catch {
    return { host: url, path: '' };
  }
}

/** Matcher for the filter box; without a filter every value matches. */
export function createSharedItemMatcher(filter: string) {
  const needle = foldCase(filter.trim());
  return {
    isActive: needle !== '',
    matches: (...values: (string | undefined)[]) =>
      !needle || values.some(value => foldCase(value ?? '').includes(needle)),
  };
}
