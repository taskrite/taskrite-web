import React from 'react';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';

export const WORKSPACE_NAME_MIN_LENGTH = 2;

/** Name form of a new workspace. The owner keeps the draft, so closing the dialog does not lose it. */
export function CreateWorkspaceDialog({
  open,
  name,
  error,
  busy,
  canSubmit,
  onNameChange,
  onClose,
  onSubmit,
}: {
  open: boolean;
  name: string;
  error: string;
  busy: boolean;
  canSubmit: boolean;
  onNameChange: (name: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const nameId = React.useId();
  return (
    <EnterpriseModal
      theme={theme}
      ariaLabel={translate(locale, 'ui.workspaceAccountsPanel.newWorkspace')}
      open={open}
      onClose={onClose}
      className="flex max-h-[calc(100dvh-2rem)] max-w-lg flex-col"
    >
      <form onSubmit={onSubmit} className="flex min-h-0 flex-col">
        <div className={`flex items-start justify-between gap-4 border-b px-6 py-5 ${workspace.border}`}>
          <div>
            <h2 className={`text-lg font-semibold ${workspace.textPrimary}`}>
              {translate(locale, 'ui.workspaceAccountsPanel.newWorkspace')}
            </h2>
            <p className={`mt-1 text-sm ${workspace.textSecondary}`}>
              {translate(locale, 'ui.workspaceAccountsPanel.manageProductsTeamOwn')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={translate(locale, 'ui.workspaceAccountsPanel.close')}
            className={`rounded-full p-2 ${workspace.buttonGhost}`}
          >
            ×
          </button>
        </div>
        <div className="space-y-4 overflow-y-auto px-6 py-5">
          <label htmlFor={nameId} className={`block text-sm font-medium ${workspace.textPrimary}`}>
            {translate(locale, 'ui.workspaceAccountsPanel.workspaceName')}
          </label>
          <input
            id={nameId}
            autoFocus
            required
            minLength={WORKSPACE_NAME_MIN_LENGTH}
            maxLength={120}
            disabled={busy}
            value={name}
            onChange={event => onNameChange(event.target.value)}
            className={`w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none ${workspace.input}`}
          />
          <p className={`rounded-lg border p-3 text-xs leading-5 ${workspace.border} ${workspace.textSecondary}`}>
            {translate(locale, 'ui.workspaceAccountsPanel.existingInvitedMembershipsPreserved')}
          </p>
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>
        <div className={`flex flex-wrap justify-end gap-2 border-t px-6 py-4 ${workspace.border}`}>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className={`rounded-lg px-4 py-2.5 text-sm font-medium ${workspace.buttonGhost}`}
          >
            {translate(locale, 'ui.workspaceAccountsPanel.cancel')}
          </button>
          <button
            disabled={!canSubmit}
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {busy
              ? translate(locale, 'ui.workspaceAccountsPanel.creating')
              : translate(locale, 'ui.workspaceAccountsPanel.createWorkspace')}
          </button>
        </div>
      </form>
    </EnterpriseModal>
  );
}
