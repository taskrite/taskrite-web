import { translate } from '@/i18n';
import React from 'react';
import { DialogTitle, Description } from '@headlessui/react';
import { EnterpriseModal } from '../layout/EnterpriseShell';
import { EnterpriseButton } from './EnterpriseButton';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

export function ConfirmationDialog({
  open,
  theme,
  title,
  description,
  objectName,
  confirmLabel,
  destructive = true,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  theme: 'light' | 'dark';
  title: string;
  description: string;
  objectName?: string;
  confirmLabel?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const locked = React.useRef(false);
  React.useEffect(() => {
    if (!open) setFailed(false);
  }, [open]);
  return (
    <EnterpriseModal open={open} theme={theme} busy={busy} onClose={onCancel} ariaLabel={title} className="max-w-md">
      <div className="space-y-4 p-5 sm:p-6">
        <DialogTitle className={`text-lg font-semibold ${workspace.textPrimary}`}>{title}</DialogTitle>
        <Description className={`text-sm leading-6 ${workspace.textBodyMuted}`}>{description}</Description>
        {objectName && (
          <p
            className={`break-words rounded-lg border p-3 text-sm font-semibold ${workspace.border} ${workspace.textPrimary}`}
          >
            {objectName}
          </p>
        )}
        {failed && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {translate(locale, 'ui.confirmationDialog.actionCouldNotCompleted')}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <EnterpriseButton theme={theme} disabled={busy} autoFocus data-autofocus onClick={onCancel}>
            {translate(locale, 'ui.confirmationDialog.cancel')}
          </EnterpriseButton>
          <EnterpriseButton
            theme={theme}
            variant={destructive ? 'destructive' : 'primary'}
            busy={busy}
            onClick={async () => {
              if (locked.current) return;
              locked.current = true;
              setBusy(true);
              setFailed(false);
              try {
                await onConfirm();
                onCancel();
              } catch {
                setFailed(true);
              } finally {
                locked.current = false;
                setBusy(false);
              }
            }}
          >
            {confirmLabel || translate(locale, 'ui.confirmationDialog.confirm')}
          </EnterpriseButton>
        </div>
      </div>
    </EnterpriseModal>
  );
}
