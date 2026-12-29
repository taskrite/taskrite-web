export type SpreadsheetCellValue = string | number | boolean | null | undefined;
export type SpreadsheetRow = Record<string, SpreadsheetCellValue>;

export function escapeCsvCell(value: SpreadsheetCellValue): string {
  const rawText = String(value ?? '');
  // eslint-disable-next-line no-control-regex -- strips/detects control characters in untrusted text on purpose
  const startsWithFormula = rawText !== '-' && /^[\t\r\n]|^[\s\u0000-\u001f]*[=+\-@]/.test(rawText);
  const text = startsWithFormula ? `'${rawText}` : rawText;
  const escaped = text.replace(/"/g, '""');
  return /[",\r\n]/.test(escaped) ? `"${escaped}"` : escaped;
}

function normalizeCsvFileName(fileName: string): string {
  const normalized = fileName.replace(/\.(xlsx|xls|csv)$/i, '');
  // eslint-disable-next-line no-control-regex -- strips/detects control characters in untrusted text on purpose
  const safeName = normalized.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim() || 'export';
  return `${safeName}.csv`;
}

function downloadTextFile(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function exportRowsToXlsx(rows: SpreadsheetRow[], sheetName: string, fileName: string): Promise<void> {
  const headers = Object.keys(rows[0] ?? {});
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map(row => headers.map(header => escapeCsvCell(row[header])).join(',')),
  ];
  const csv = `\uFEFF${csvLines.join('\r\n')}`;
  const safeSheetName = sheetName.trim() || 'Export';
  downloadTextFile(
    csv,
    normalizeCsvFileName(fileName),
    `text/csv;charset=utf-8;name=${encodeURIComponent(safeSheetName)}.csv`,
  );
}
