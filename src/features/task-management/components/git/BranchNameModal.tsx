import { translate } from '@/i18n';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import React from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { getGitLabConfigKey } from '../../utils/git/gitLabConfig';
import type { GitLabIntegrationConfig } from '../../types';

export type BranchNameModalProps = {
  gitLabConfigs: GitLabIntegrationConfig[];
  selectedGitLabConfig: GitLabIntegrationConfig | null;
  selectedGitLabProjectKey: string;
  branchDraftName: string;
  creatingBranch: boolean;
  isBranchCreateOnlyFlow: boolean;
  locale: string;
  theme: string | boolean;
  onClose: () => void;
  onGitLabProjectChange: (key: string) => void;
  onBranchDraftNameChange: (name: string) => void;
  onCreateBranch: () => void;
};

const BranchNameModal: React.FC<BranchNameModalProps> = ({
  gitLabConfigs,
  selectedGitLabConfig,
  selectedGitLabProjectKey,
  branchDraftName,
  creatingBranch,
  isBranchCreateOnlyFlow,
  locale,
  theme,
  onClose,
  onGitLabProjectChange,
  onBranchDraftNameChange,
  onCreateBranch,
}) => {
  const isDark = theme === 'dark' || theme === true;
  const workspace = getWorkspaceStyles(isDark);

  const dialogRef = React.useRef<HTMLDivElement>(null);
  const dialogTitleId = React.useId();
  useDialogFocus(true, dialogRef, onClose);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        tabIndex={-1}
        className={`w-full max-w-lg rounded-xl border p-6 ${workspace.modal}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id={dialogTitleId} className={`text-lg font-semibold ${workspace.textPrimary}`}>
              {translate(locale, 'ui.branchNameModal.enterBranchName')}
            </h3>
            <p className={`mt-1 text-sm leading-6 ${workspace.textSecondary}`}>
              {isBranchCreateOnlyFlow
                ? translate(locale, 'ui.branchNameModal.enterBranchNameCreate')
                : translate(locale, 'ui.branchNameModal.enterBranchNameCreate2')}
            </p>
          </div>
          <button onClick={onClose} className={`rounded-lg px-2 py-1 text-sm ${workspace.buttonGhost}`}>
            ×
          </button>
        </div>

        <div className="mt-5 grid gap-4">
          {gitLabConfigs.length > 0 && (
            <label className="space-y-2 text-sm">
              <span className={`block font-medium ${workspace.textPrimary}`}>
                {translate(locale, 'ui.branchNameModal.gitlabProject')}
              </span>
              <select
                value={selectedGitLabProjectKey}
                onChange={event => onGitLabProjectChange(event.target.value)}
                className={`w-full rounded-xl border px-3 py-2 ${workspace.inputSoft}`}
              >
                <option value="">{translate(locale, 'ui.branchNameModal.selectGitlabProject')}</option>
                {gitLabConfigs.map(config => (
                  <option key={getGitLabConfigKey(config)} value={getGitLabConfigKey(config)}>
                    {config.projectName || config.projectId}
                  </option>
                ))}
              </select>
              {selectedGitLabConfig && (
                <span className={`block text-xs ${workspace.textSecondary}`}>
                  {translate(locale, 'auto.branchName_defaultBranch', {
                    project: selectedGitLabConfig.projectName || selectedGitLabConfig.projectId,
                    branch: selectedGitLabConfig.defaultBranch || translate(locale, 'ui.branchNameModal.gitlabProject'),
                  })}
                </span>
              )}
            </label>
          )}

          <label className="space-y-2 text-sm">
            <span className={`block font-medium ${workspace.textPrimary}`}>
              {translate(locale, 'ui.branchNameModal.branchName')}
            </span>
            <input
              value={branchDraftName}
              onChange={event => onBranchDraftNameChange(event.target.value)}
              className={`w-full rounded-xl border px-3 py-2 ${workspace.inputSoft}`}
              placeholder={translate(locale, 'ui.branchNameModal.featureTaskExample')}
            />
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onClose}
            className={`rounded-xl border px-4 py-2 text-sm font-medium ${workspace.buttonSecondary}`}
          >
            {translate(locale, 'ui.branchNameModal.cancel')}
          </button>
          <button
            onClick={onCreateBranch}
            disabled={creatingBranch}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creatingBranch
              ? translate(locale, 'ui.branchNameModal.creating')
              : isBranchCreateOnlyFlow
                ? translate(locale, 'ui.branchNameModal.linkBranch')
                : translate(locale, 'ui.branchNameModal.createBranchMove')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BranchNameModal;
