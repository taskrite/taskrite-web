import { safeHttpUrl } from '@/lib/security/navigationSecurity';
import { translate } from '@/i18n';
import React from 'react';
import type { TaskGitCommit } from '../../types';

type TaskCommitsPanelProps = {
  taskCommits: TaskGitCommit[];
  loadingTaskCommits: boolean;
  branchName?: string | null;
  locale: string;
  theme: string | boolean;
  formatDateSafe: (dateString: string) => string;
  onShowDiff: (sha: string) => void;
  children?: React.ReactNode;
};

const isDarkTheme = (theme: string | boolean) => theme === 'dark' || theme === true;

const TaskCommitsPanel: React.FC<TaskCommitsPanelProps> = ({
  taskCommits,
  loadingTaskCommits,
  branchName,
  locale,
  theme,
  formatDateSafe,
  onShowDiff,
  children,
}) => {
  const isDark = isDarkTheme(theme);

  return (
    <div className="min-w-0 px-0 py-1">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 className={`text-sm font-semibold text-tr-text-primary`}>
            {translate(locale, 'ui.taskCommitsPanel.branchCommits')}
          </h3>
          {branchName ? (
            <p className={`mt-1 text-xs text-slate-500`}>
              {translate(locale, 'auto.taskCommits_trackedBranch', { branch: branchName ?? '' })}
            </p>
          ) : null}
        </div>
        <div
          className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-300`}
        >
          {taskCommits.length} {translate(locale, 'ui.taskCommitsPanel.commits')}
        </div>
      </div>

      {loadingTaskCommits ? (
        <div className={`py-8 text-center text-tr-text-tertiary`}>
          <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
          <p className="text-sm font-semibold">{translate(locale, 'ui.taskCommitsPanel.loadingCommits')}</p>
        </div>
      ) : taskCommits.length === 0 ? (
        <div
          className={`rounded-md border px-4 py-5 text-sm border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900/25 dark:text-slate-500`}
        >
          <p className="text-sm font-semibold">{translate(locale, 'ui.taskCommitsPanel.noCommitsYet')}</p>
          <p className="mt-1 text-xs">{translate(locale, 'ui.taskCommitsPanel.linkBranchPushCommits')}</p>
        </div>
      ) : (
        <div
          className={`overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/20`}
        >
          {taskCommits.map(commit => (
            <CommitCard
              key={commit.sha}
              commit={commit}
              isDark={isDark}
              locale={locale}
              formatDateSafe={formatDateSafe}
              onShowDiff={onShowDiff}
            />
          ))}
          {children}
        </div>
      )}
    </div>
  );
};

type CommitCardProps = {
  commit: TaskGitCommit;
  isDark: boolean;
  locale: string;
  formatDateSafe: (dateString: string) => string;
  onShowDiff: (sha: string) => void;
};

const CommitCard: React.FC<CommitCardProps> = ({ commit, locale, formatDateSafe, onShowDiff }) => (
  <div
    className={`border-b p-3 transition-all last:border-b-0 border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/55`}
  >
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold bg-tr-surface-hover text-tr-text-secondary`}>
            {commit.shortSha || commit.sha.slice(0, 8)}
          </span>
          {commit.pipelineStatus && (
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300`}
            >
              {commit.pipelineStatus}
            </span>
          )}
        </div>
        <p className={`mt-2 text-sm font-semibold text-tr-text-primary`}>{commit.title}</p>
        {commit.message && commit.message !== commit.title && (
          <p className={`mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400`}>{commit.message}</p>
        )}
        <div className={`mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400`}>
          <span>{commit.authorName || '-'}</span>
          <span>{formatDateSafe(commit.committedDate)}</span>
          {(commit.additions !== null || commit.deletions !== null || commit.totalChanges !== null) && (
            <span>
              +{commit.additions ?? 0} / -{commit.deletions ?? 0} / {commit.totalChanges ?? 0}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col items-end gap-2">
        {commit.webUrl && (
          <a
            href={safeHttpUrl(commit.webUrl)}
            target="_blank"
            rel="noreferrer"
            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:border-0'}`}
          >
            GitLab
          </a>
        )}
        <button
          className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${'bg-blue-50 text-blue-700 border border-blue-200/80 hover:bg-blue-100 dark:bg-blue-700/60 dark:text-white dark:hover:bg-blue-600 dark:border-0'}`}
          onClick={() => onShowDiff(commit.sha)}
        >
          {translate(locale, 'ui.taskCommitsPanel.showDiff')}
        </button>
      </div>
    </div>
  </div>
);

export default TaskCommitsPanel;
