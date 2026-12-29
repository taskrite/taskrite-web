import { translate } from '@/i18n';
import React from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { Task } from '../../types';

type BranchPromptModalProps = {
  task: Task;
  locale: string;
  theme: string | boolean;
  onClose: () => void;
  onDecline: () => void;
  onAccept: () => void;
};

const BranchPromptModal: React.FC<BranchPromptModalProps> = ({ task, locale, theme, onClose, onDecline, onAccept }) => {
  const isDark = theme === 'dark' || theme === true;
  const workspace = getWorkspaceStyles(isDark);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className={`w-full max-w-lg rounded-xl border p-6 ${workspace.modal}`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className={`text-lg font-semibold ${workspace.textPrimary}`}>
              {translate(locale, 'ui.branchPromptModal.createBranchFirst')}
            </h3>
            <p className={`mt-1 text-sm leading-6 ${workspace.textSecondary}`}>
              {translate(locale, 'ui.branchPromptModal.taskMovingProgressColumn')}
            </p>
          </div>
          <button onClick={onClose} className={`rounded-lg px-2 py-1 text-sm ${workspace.buttonGhost}`}>
            ×
          </button>
        </div>

        <div className={`mt-4 rounded-lg border px-4 py-3 ${workspace.surfaceSoft} ${workspace.border}`}>
          <p className={`text-sm font-semibold ${workspace.textPrimary}`}>{task.title}</p>
          <p className={`mt-1 text-xs ${workspace.textSecondary}`}>
            {translate(locale, 'ui.branchPromptModal.targetStatusProgress')}
          </p>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onDecline}
            className={`rounded-xl border px-4 py-2 text-sm font-medium ${workspace.buttonSecondary}`}
          >
            {translate(locale, 'ui.branchPromptModal.noJustMove')}
          </button>
          <button
            onClick={onAccept}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            {translate(locale, 'ui.branchPromptModal.yesCreateBranch')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BranchPromptModal;
