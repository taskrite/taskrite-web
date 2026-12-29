import React from 'react';
import { escapeCsvCell, exportRowsToXlsx, type SpreadsheetRow } from '@/lib/files/spreadsheetExport';
import type { RequestFailure, TimeEntry, WorkCategory } from '../types';
import { getTodayLocalDate } from '../utils/dateTime';
import { isClockworkBillable } from '../utils/model';

/** Downloads of the worklogs on screen. Nothing is exported while they could not be loaded. */
export function useClockworkExport({
  exportEntries,
  entriesFailure,
  getCategoryLabel,
  onError,
}: {
  exportEntries: TimeEntry[];
  entriesFailure: RequestFailure | null;
  getCategoryLabel: (category: WorkCategory) => string;
  onError: () => void;
}) {
  const [exporting, setExporting] = React.useState(false);

  const exportRows = () =>
    exportEntries.map((entry): SpreadsheetRow => ({
      ID: entry.id,
      Project: entry.project,
      Task: entry.task,
      Category: getCategoryLabel(entry.category),
      Hours: entry.hours,
      Date: entry.date,
      Start: entry.startTime || '',
      End: entry.endTime || '',
      User: entry.developer,
      Notes: entry.notes || '',
      'Task ID': entry.taskId || '',
      Billable: isClockworkBillable(entry) ? 'Yes' : 'No',
    }));

  const exportExcelCsv = async () => {
    if (entriesFailure || exportEntries.length === 0) return;
    setExporting(true);
    try {
      await exportRowsToXlsx(exportRows(), 'Clockwork', `clockwork_${getTodayLocalDate()}.csv`);
    } catch {
      onError();
    } finally {
      setExporting(false);
    }
  };

  const exportCsv = () => {
    if (entriesFailure || exportEntries.length === 0) return;
    const rows = exportRows();
    const headers = Object.keys(rows[0] ?? {});
    const csv = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map(row => headers.map(header => escapeCsvCell(row[header])).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `clockwork_${getTodayLocalDate()}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return { exporting, exportExcelCsv, exportCsv };
}
