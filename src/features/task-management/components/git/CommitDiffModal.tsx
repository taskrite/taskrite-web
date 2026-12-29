import { translate } from '@/i18n';
import React from 'react';
import Modal from '@/components/ui/Modal';
import type { CommitDiffFile, CommitDiffModalState } from '../../types';

type CommitDiffModalProps = {
  modal: CommitDiffModalState;
  selectedFile: CommitDiffFile | null;
  branchName?: string | null;
  locale: string;
  theme: string | boolean;
  sectionRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  onClose: () => void;
  onFocusFile: (fileId: string) => void;
};

const getStatusTone = (status: CommitDiffFile['status']) => {
  if (status === 'added') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
  }

  if (status === 'deleted') {
    return 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300';
  }

  if (status === 'renamed') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300';
  }

  return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300';
};

const getLineTone = (lineType: string) => {
  if (lineType === 'addition') {
    return 'bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200';
  }

  if (lineType === 'deletion') {
    return 'bg-red-50 text-red-900 dark:bg-red-500/10 dark:text-red-200';
  }

  if (lineType === 'meta') {
    return 'bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200';
  }

  return 'text-tr-text-secondary';
};

const stripDiffPrefix = (path: string) => path.replace(/^[ab]\//, '');

const CommitDiffModal: React.FC<CommitDiffModalProps> = ({
  modal,
  selectedFile,
  branchName,
  locale,
  sectionRefs,
  onClose,
  onFocusFile,
}) => {
  return (
    <Modal open={!!modal} onClose={onClose} closeLabel={translate(locale, 'common.close')}>
      <div className={`h-[min(82vh,860px)] w-[min(1120px,92vw)] overflow-hidden bg-tr-surface text-tr-text-primary`}>
        <div
          className={`flex items-center justify-between border-b px-5 py-4 border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-950/70`}
        >
          <div>
            <h2 className="text-lg font-bold">{translate(locale, 'ui.commitDiffModal.commitChanges')}</h2>
            <p className={`mt-1 text-xs text-tr-text-tertiary`}>
              {modal.sha.slice(0, 8)} - {branchName}
            </p>
          </div>
          <span
            className={`rounded-xl px-2.5 py-1 text-xs font-semibold ${'bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-0'}`}
          >
            {modal.files?.length ?? 0} {translate(locale, 'ui.commitDiffModal.files')}
          </span>
        </div>

        {modal.loading ? (
          <div className="flex h-[calc(82vh-88px)] items-center justify-center">
            <div className={`text-center text-tr-text-tertiary`}>
              <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
              <p className="text-sm font-semibold">{translate(locale, 'ui.commitDiffModal.loadingDiff')}</p>
            </div>
          </div>
        ) : modal.error ? (
          <div className="flex h-[calc(82vh-88px)] items-center justify-center px-6">
            <div
              className={`max-w-md rounded-xl border px-5 py-4 text-center border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300`}
            >
              <p className="text-sm font-semibold">{modal.error}</p>
            </div>
          </div>
        ) : modal.files && modal.files.length > 0 ? (
          <div className="grid h-[calc(82vh-88px)] grid-cols-1 overflow-hidden lg:grid-cols-[320px_minmax(0,1fr)]">
            <div
              className={`overflow-y-auto border-r border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/35`}
            >
              <div className="space-y-2 p-3">
                {modal.files.map(file => {
                  const isActive = selectedFile?.id === file.id;
                  const statusTone = getStatusTone(file.status);

                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => onFocusFile(file.id)}
                      className={`w-full rounded-lg border px-3.5 py-3 text-left transition-colors ${
                        isActive
                          ? 'border-indigo-200 bg-white dark:border-indigo-500/35 dark:bg-indigo-500/10'
                          : 'border-slate-200 bg-white/92 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700 dark:hover:bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={`truncate text-sm font-semibold text-tr-text-primary`}>{file.displayPath}</p>
                          {file.oldPath !== file.newPath && (
                            <p className={`mt-1 truncate text-[11px] text-slate-500`}>
                              {stripDiffPrefix(file.oldPath)} {'->'} {stripDiffPrefix(file.newPath)}
                            </p>
                          )}
                        </div>
                        <span
                          className={`rounded-xl px-2 py-1 text-[11px] font-bold uppercase tracking-[0.14em] ${statusTone}`}
                        >
                          {file.status}
                        </span>
                      </div>
                      <div className={`mt-3 flex items-center gap-2 text-[11px] text-tr-text-tertiary`}>
                        <span className="font-semibold text-emerald-500">+{file.additions}</span>
                        <span className="font-semibold text-red-500">-{file.deletions}</span>
                        <span>
                          {file.hunks.length} {translate(locale, 'ui.commitDiffModal.hunks')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`overflow-y-auto bg-tr-surface`}>
              <div className="space-y-5 p-4">
                {selectedFile ? (
                  <div
                    key={`detail-${selectedFile.id}`}
                    ref={node => {
                      sectionRefs.current[selectedFile.id] = node;
                    }}
                    className={`rounded-xl border transition-colors border-indigo-200 bg-indigo-50/30 dark:border-indigo-500/35 dark:bg-indigo-500/5`}
                  >
                    <div
                      className={`sticky top-0 z-10 rounded-t-xl border-b px-4 py-3 border-indigo-200/70 bg-white/95 dark:border-indigo-500/20 dark:bg-slate-950/92`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-xl px-2.5 py-1 text-xs font-semibold ${'bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-0'}`}
                        >
                          {selectedFile.displayPath}
                        </span>
                        <span className="text-xs font-semibold text-emerald-500">+{selectedFile.additions}</span>
                        <span className="text-xs font-semibold text-red-500">-{selectedFile.deletions}</span>
                        <span
                          className={`rounded-xl px-2 py-1 text-[11px] font-bold uppercase tracking-[0.14em] bg-tr-surface-hover text-tr-text-secondary`}
                        >
                          {selectedFile.status}
                        </span>
                      </div>
                      {selectedFile.oldPath !== selectedFile.newPath && (
                        <p className={`mt-2 text-[11px] text-slate-500`}>
                          {stripDiffPrefix(selectedFile.oldPath)} {'->'} {stripDiffPrefix(selectedFile.newPath)}
                        </p>
                      )}
                    </div>

                    <div className="space-y-4 p-4">
                      {selectedFile.hunks.map((hunk, hunkIndex) => (
                        <div
                          key={`${selectedFile.id}-hunk-${hunkIndex}`}
                          className={`overflow-hidden rounded-lg border border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/70`}
                        >
                          <div
                            className={`border-b px-4 py-2 font-mono text-[11px] border-slate-200 bg-white text-sky-700 dark:border-slate-800 dark:bg-slate-900 dark:text-sky-300`}
                          >
                            {hunk.header}
                          </div>
                          <div className="overflow-x-auto">
                            <div className="min-w-full font-mono text-[12px]">
                              {hunk.lines.map((line, lineIndex) => (
                                <div
                                  key={`${selectedFile.id}-line-${hunkIndex}-${lineIndex}`}
                                  className={`whitespace-pre px-4 py-1.5 ${getLineTone(line.type)}`}
                                >
                                  {line.content || ' '}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4">
            <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-4 text-xs text-white">
              {modal.rawDiff || modal.diff}
            </pre>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default CommitDiffModal;
