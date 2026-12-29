import { translate } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { getFileTypeLabel } from '../utils/workspaceHelpers';
import type { MergeRequestDiffFile, MergeRequestDiffLine, StatusTone } from '../types';
import { EmptyWorkspaceState, SectionEyebrow, StatusBadge } from './WorkspacePrimitives';

type MergeRequestChangesTabProps = {
  files: MergeRequestDiffFile[];
  selectedFile: MergeRequestDiffFile | null;
  onSelectFile: (fileId: string) => void;
};

export function MergeRequestChangesTab({ files, selectedFile, onSelectFile }: MergeRequestChangesTabProps) {
  const { locale, t, workspace } = useWorkspaceView();
  const additions = files.reduce((sum, file) => sum + file.additions, 0);
  return (
    <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
      <p className={`text-xs xl:col-span-2 ${workspace.textSecondary}`}>{t('gitlabWorkspace.diffLimit')}</p>
      <section className={`rounded-md border px-4 py-4 ${workspace.surfaceSoft}`}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text163')}</SectionEyebrow>
            <div className={`mt-2 text-sm font-semibold ${workspace.textPrimary}`}>
              {files.length} {translate(locale, 'gitlabWorkspace.text164')}
            </div>
          </div>
          <StatusBadge label={translate(locale, 'ui.gitLabWorkspace.additions', { count: additions })} tone="success" />
        </div>

        <div className="mt-4 space-y-2 overflow-y-auto pr-1 xl:max-h-[900px]">
          {files.length ? (
            files.map(file => (
              <ChangedFileButton
                key={file.id}
                file={file}
                isSelected={selectedFile?.id === file.id}
                onSelect={() => onSelectFile(file.id)}
              />
            ))
          ) : (
            <EmptyWorkspaceState
              title={translate(locale, 'gitlabWorkspace.text165')}
              description={translate(locale, 'gitlabWorkspace.text166')}
            />
          )}
        </div>
      </section>

      <section className={`rounded-md border ${workspace.surfaceSoft}`}>
        {selectedFile ? (
          <FileDiff file={selectedFile} />
        ) : (
          <div className={`flex min-h-[520px] items-center justify-center text-sm ${workspace.textSecondary}`}>
            {translate(locale, 'gitlabWorkspace.text168')}
          </div>
        )}
      </section>
    </div>
  );
}

const FILE_STATUS_TONES: Record<MergeRequestDiffFile['status'], StatusTone> = {
  added: 'success',
  deleted: 'danger',
  renamed: 'warning',
  modified: 'info',
};

const FILE_BUTTON_CLASSES = {
  light: {
    selected: 'border-blue-200 bg-blue-50/90',
    idle: 'border-slate-200 bg-white/90 hover:bg-white',
  },
  dark: {
    selected: 'border-blue-400/40 bg-blue-500/10',
    idle: 'border-slate-800 bg-slate-950/60 hover:bg-slate-900',
  },
};

function ChangedFileButton({
  file,
  isSelected,
  onSelect,
}: {
  file: MergeRequestDiffFile;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const { theme, workspace } = useWorkspaceView();
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-md border px-3 py-3 text-left transition ${FILE_BUTTON_CLASSES[theme][isSelected ? 'selected' : 'idle']}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded-md px-2 py-1 text-[11px] font-semibold bg-tr-surface-hover text-tr-text-secondary">
              {getFileTypeLabel(file.extension)}
            </span>
            <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>{file.displayPath}</div>
          </div>
          <div className={`mt-2 flex flex-wrap items-center gap-2 text-xs ${workspace.textSecondary}`}>
            <span>+{file.additions}</span>
            <span>·</span>
            <span>-{file.deletions}</span>
            {/* The status comes from GitLab unchecked, so an unknown one is still possible. */}
            <StatusBadge label={file.status} tone={FILE_STATUS_TONES[file.status] ?? 'info'} />
          </div>
        </div>
      </div>
    </button>
  );
}

const DIFF_LINE_CLASSES: Record<'light' | 'dark', Record<MergeRequestDiffLine['type'], string>> = {
  light: {
    addition: 'bg-emerald-50 text-emerald-800',
    deletion: 'bg-rose-50 text-rose-800',
    meta: 'bg-tr-surface-muted text-tr-text-tertiary',
    context: 'text-tr-text-secondary',
  },
  dark: {
    addition: 'bg-emerald-500/10 text-emerald-200',
    deletion: 'bg-rose-500/10 text-rose-200',
    meta: 'bg-tr-surface-muted text-tr-text-tertiary',
    context: 'text-tr-text-secondary',
  },
};

function FileDiff({ file }: { file: MergeRequestDiffFile }) {
  const { theme, locale, workspace } = useWorkspaceView();
  const surfaceClass = theme === 'dark' ? 'bg-[#020617]' : 'bg-white';
  const hunkHeaderClass = theme === 'dark' ? 'bg-slate-900/90 text-sky-200' : 'bg-sky-50 text-sky-700';
  return (
    <div className="flex h-full min-h-[620px] flex-col">
      <div
        className={`sticky top-0 z-10 flex items-center justify-between gap-3 border-b px-5 py-4 backdrop-blur ${workspace.headerSurface}`}
      >
        <div className="min-w-0">
          <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>{file.displayPath}</div>
          <div className={`mt-1 text-xs ${workspace.textSecondary}`}>
            {file.oldPath || '/dev/null'} → {file.newPath || '/dev/null'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge label={`+${file.additions}`} tone="success" />
          <StatusBadge label={`-${file.deletions}`} tone="danger" />
        </div>
      </div>

      <div className={`${surfaceClass} overflow-x-auto overflow-y-auto`}>
        {file.hunks.length ? (
          file.hunks.map((hunk, hunkIndex) => (
            <div key={`${file.id}-${hunkIndex}`} className={hunkIndex > 0 ? `border-t ${workspace.border}` : ''}>
              <div className={`${hunkHeaderClass} px-5 py-2 font-mono text-[11px]`}>{hunk.header}</div>
              {hunk.lines.map((line, lineIndex) => (
                <DiffLine
                  key={`${file.id}-${hunkIndex}-${lineIndex}`}
                  line={line}
                  className={DIFF_LINE_CLASSES[theme][line.type]}
                  borderClass={workspace.border}
                />
              ))}
            </div>
          ))
        ) : (
          <div className={`px-5 py-8 text-sm ${workspace.textSecondary}`}>
            {translate(locale, 'gitlabWorkspace.text167')}
          </div>
        )}
      </div>
    </div>
  );
}

/** Rendered thousands of times for a large diff, so it gets its classes instead of reading the contexts. */
function DiffLine({
  line,
  className,
  borderClass,
}: {
  line: MergeRequestDiffLine;
  className: string;
  borderClass: string;
}) {
  const numberClass = `border-r px-3 py-1 text-right ${borderClass}`;
  return (
    <div className={`grid grid-cols-[72px_72px_minmax(0,1fr)] gap-0 font-mono text-[12px] leading-6 ${className}`}>
      <div className={numberClass}>{line.oldNumber ?? ''}</div>
      <div className={numberClass}>{line.newNumber ?? ''}</div>
      <div className="px-4 py-1 whitespace-pre">{line.content || ' '}</div>
    </div>
  );
}
