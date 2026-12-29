import React from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import FileDownloadOutlinedIcon from '@/components/icons/material/FileDownloadOutlined';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { exportRowsToXlsx } from '@/lib/files/spreadsheetExport';
import { saveBlob } from '@/lib/files/saveBlob';
import type { SupportTicket } from '../../types';
import { rowsToCsv, ticketExportFileName, ticketExportRows } from '../../utils/ticketExport';

type Props = {
  /** The rows on screen: the export covers the current page, not the whole queue. */
  tickets: SupportTicket[];
  loading: boolean;
  buttonClassName: string;
};

export default function SupportTicketExportMenu({ tickets, loading, buttonClassName }: Props) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const [exporting, setExporting] = React.useState(false);
  const scopeText = translate(locale, 'supportWorkspace.exportScope', { count: tickets.length });

  const reportNothingToExport = () => {
    if (tickets.length > 0) return false;
    addNotification(t('supportTickets.export.noData') || 'No tickets to export', 'info');
    return true;
  };
  const reportSuccess = () => addNotification(t('supportTickets.export.success') || 'Export complete', 'success');

  const exportToExcel = async () => {
    if (reportNothingToExport()) return;
    setExporting(true);
    try {
      await exportRowsToXlsx(ticketExportRows(tickets, t), 'Support Tickets', ticketExportFileName('xlsx'));
      reportSuccess();
    } catch (error) {
      console.error('Export error', error);
      addNotification(getApiErrorMessage(error, { locale, operation: 'support.manage' }), 'error');
    } finally {
      setExporting(false);
    }
  };

  const exportToCsv = () => {
    if (reportNothingToExport()) return;
    const csv = rowsToCsv(ticketExportRows(tickets, t));
    saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), ticketExportFileName('csv'));
    reportSuccess();
  };

  return (
    <Menu as="div" className="support-export">
      <MenuButton
        disabled={!tickets.length || loading || exporting}
        aria-busy={exporting}
        className={`support-export-trigger ${buttonClassName}`}
      >
        <FileDownloadOutlinedIcon aria-hidden="true" fontSize="small" />
        {t('supportWorkspace.exportPage')}
      </MenuButton>
      <MenuItems className="support-export-options" aria-label={scopeText}>
        <p aria-hidden="true">{scopeText}</p>
        <MenuItem as="button" type="button" onClick={() => void exportToExcel()}>
          {t('supportWorkspace.excelCsv')}
        </MenuItem>
        <MenuItem as="button" type="button" onClick={exportToCsv}>
          CSV (.csv)
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}
