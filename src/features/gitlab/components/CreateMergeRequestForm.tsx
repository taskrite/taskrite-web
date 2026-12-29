import type { ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { translate } from '@/i18n';
import { safeMarkdownUrlTransform } from '@/lib/security/markdownSecurity';
import type { MergeRequestDraft, useMergeRequestDraft } from '../hooks/useMergeRequestDraft';
import type { useRepositoryBranches } from '../hooks/useRepositoryBranches';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { getConfigLabel } from '../utils/workspaceHelpers';
import type { GitLabBranch, GitLabConfig, StatusTone } from '../types';
import { SectionEyebrow, StatusBadge } from './WorkspacePrimitives';

type CreateMergeRequestFormProps = {
  configs: GitLabConfig[];
  form: ReturnType<typeof useMergeRequestDraft>;
  branches: ReturnType<typeof useRepositoryBranches>;
  saving: boolean;
  canCreate: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  onBack: () => void;
};

export function CreateMergeRequestForm({
  configs,
  form,
  branches,
  saving,
  canCreate,
  onSubmit,
  onCancel,
  onBack,
}: CreateMergeRequestFormProps) {
  const { locale, workspace, inputClass } = useWorkspaceView();
  const { draft, updateDraft } = form;
  return (
    <section
      className={`rounded-md border p-6 shadow-[0_18px_46px_-42px_rgba(15,23,42,0.38)] md:p-7 ${workspace.surface}`}
    >
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SectionEyebrow>{translate(locale, 'ui.gitLabWorkspace.createFlow')}</SectionEyebrow>
          <div className={`mt-2 text-2xl font-semibold tracking-[-0.03em] ${workspace.textPrimary}`}>
            {translate(locale, 'ui.gitLabWorkspace.createNewMergeRequest')}
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          className={`rounded-md border px-4 py-2.5 text-sm font-semibold ${workspace.buttonSecondary}`}
        >
          {translate(locale, 'ui.gitLabWorkspace.backList')}
        </button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_320px]">
        <div className="space-y-5">
          <BranchStatus branches={branches} hasRepository={Boolean(Number(draft.configId))} />
          <div className="grid gap-4 md:grid-cols-2">
            <LabeledField label={translate(locale, 'gitlabWorkspace.text56')}>
              <select
                value={draft.configId}
                onChange={event => form.selectRepository(event.target.value, configs)}
                className={inputClass}
              >
                {configs.map(config => (
                  <option key={config.id} value={config.id}>
                    {getConfigLabel(config)}
                  </option>
                ))}
              </select>
            </LabeledField>
            <LabeledField label={translate(locale, 'gitlabWorkspace.text57')}>
              <input
                value={draft.title}
                onChange={event => updateDraft({ title: event.target.value })}
                className={inputClass}
                placeholder={translate(locale, 'gitlabWorkspace.text219')}
              />
            </LabeledField>
            <BranchSelect
              labelKey="gitlabWorkspace.text58"
              ariaLabelKey="gitlabWorkspace.sourceBranch"
              placeholderKey="gitlabWorkspace.text61"
              value={draft.sourceBranch}
              branches={branches.branches}
              loading={branches.loading}
              onChange={sourceBranch => updateDraft({ sourceBranch })}
            />
            <BranchSelect
              labelKey="gitlabWorkspace.text59"
              ariaLabelKey="gitlabWorkspace.targetBranch"
              placeholderKey="gitlabWorkspace.text62"
              value={draft.targetBranch}
              branches={branches.branches}
              loading={branches.loading}
              onChange={targetBranch => updateDraft({ targetBranch })}
            />
          </div>

          <DescriptionField form={form} />
          <BranchComparison draft={draft} />

          <label className={`flex items-center gap-3 rounded-md border px-4 py-3 ${workspace.surfaceSoft}`}>
            <input
              type="checkbox"
              checked={draft.removeSourceBranch}
              onChange={event => updateDraft({ removeSourceBranch: event.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <div>
              <div className={`text-sm font-semibold ${workspace.textPrimary}`}>
                {translate(locale, 'ui.gitLabWorkspace.removeSourceBranchAfter')}
              </div>
              <div className={`text-xs ${workspace.textSecondary}`}>
                {translate(locale, 'ui.gitLabWorkspace.keepRepositoryTidyAutomatic')}
              </div>
            </div>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onSubmit}
              disabled={saving || !canCreate}
              title={!canCreate ? translate(locale, 'gitlabWorkspace.text212') : undefined}
              className={`rounded-md px-5 py-3 text-sm font-semibold ${workspace.buttonPrimary} ${saving ? 'opacity-70' : ''} disabled:opacity-50`}
            >
              {translate(locale, saving ? 'ui.gitLabWorkspace.creating' : 'gitlabWorkspace.text70')}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className={`rounded-md border px-5 py-3 text-sm font-semibold ${workspace.buttonSecondary}`}
            >
              {translate(locale, 'ui.gitLabWorkspace.cancel')}
            </button>
          </div>
        </div>

        <DraftSummary draft={draft} configs={configs} />
      </div>
    </section>
  );
}

function LabeledField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-2">
      <SectionEyebrow>{label}</SectionEyebrow>
      {children}
    </label>
  );
}

function BranchStatus({
  branches,
  hasRepository,
}: {
  branches: CreateMergeRequestFormProps['branches'];
  hasRepository: boolean;
}) {
  const { t, workspace } = useWorkspaceView();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`text-xs ${workspace.textSecondary}`}>{t('gitlabWorkspace.branchScope')}</span>
        <button
          type="button"
          disabled={!hasRepository || branches.loading}
          onClick={() => void branches.reload()}
          className={`rounded-md border px-3 py-2 text-xs font-semibold ${workspace.buttonSecondary} disabled:opacity-50`}
        >
          {t('gitlabWorkspace.reloadBranches')}
        </button>
      </div>
      {branches.error && (
        <div role="alert" className="gl-notice">
          {branches.error}
        </div>
      )}
      {!branches.error && branches.isEmpty && (
        <div role="status" className="gl-notice">
          {t('gitlabWorkspace.noBranches')}
        </div>
      )}
    </>
  );
}

function BranchSelect({
  labelKey,
  ariaLabelKey,
  placeholderKey,
  value,
  branches,
  loading,
  onChange,
}: {
  labelKey: string;
  ariaLabelKey: string;
  placeholderKey: string;
  value: string;
  branches: GitLabBranch[];
  loading: boolean;
  onChange: (branch: string) => void;
}) {
  const { locale, t, inputClass } = useWorkspaceView();
  return (
    <LabeledField label={translate(locale, labelKey)}>
      <select
        aria-label={t(ariaLabelKey)}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={inputClass}
        disabled={loading || branches.length === 0}
      >
        <option value="">{translate(locale, loading ? 'gitlabWorkspace.text60' : placeholderKey)}</option>
        {branches.map(branch => (
          <option key={branch.name} value={branch.name}>
            {branch.name}
          </option>
        ))}
      </select>
    </LabeledField>
  );
}

const DESCRIPTION_MODES = [
  { mode: 'write', label: { tr: 'Yaz', en: 'write' } },
  { mode: 'preview', label: { tr: 'Önizleme', en: 'preview' } },
] as const;

function DescriptionField({ form }: Pick<CreateMergeRequestFormProps, 'form'>) {
  const { locale, workspace, inputClass, activeTabClass } = useWorkspaceView();
  const { draft, updateDraft, descriptionMode, setDescriptionMode } = form;
  return (
    <label className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text63')}</SectionEyebrow>
        <div className={`inline-flex rounded-md border p-1 ${workspace.surfaceSoft}`}>
          {DESCRIPTION_MODES.map(({ mode, label }) => (
            <button
              key={mode}
              type="button"
              aria-pressed={descriptionMode === mode}
              onClick={() => setDescriptionMode(mode)}
              className={`rounded px-2.5 py-1 text-xs font-semibold capitalize ${descriptionMode === mode ? activeTabClass : workspace.buttonGhost}`}
            >
              {label[locale]}
            </button>
          ))}
        </div>
      </div>
      {descriptionMode === 'write' ? (
        <textarea
          value={draft.description}
          onChange={event => updateDraft({ description: event.target.value })}
          className={`${inputClass} min-h-[220px] resize-y`}
          placeholder={translate(locale, 'gitlabWorkspace.text220')}
        />
      ) : (
        <div
          className={`min-h-[220px] whitespace-pre-wrap rounded-md border px-4 py-3 text-sm leading-7 ${workspace.input}`}
        >
          {draft.description.trim() ? (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              skipHtml
              urlTransform={safeMarkdownUrlTransform}
              disallowedElements={['img']}
            >
              {draft.description}
            </ReactMarkdown>
          ) : (
            translate(locale, 'gitlabWorkspace.text64')
          )}
        </div>
      )}
    </label>
  );
}

function compareBranches({ sourceBranch, targetBranch }: MergeRequestDraft): { labelKey: string; tone: StatusTone } {
  if (!sourceBranch || !targetBranch) return { labelKey: 'gitlabWorkspace.text66', tone: 'neutral' };
  if (sourceBranch === targetBranch) return { labelKey: 'gitlabWorkspace.text67', tone: 'danger' };
  return { labelKey: 'gitlabWorkspace.text68', tone: 'success' };
}

function BranchComparison({ draft }: { draft: MergeRequestDraft }) {
  const { locale, workspace } = useWorkspaceView();
  const { labelKey, tone } = compareBranches(draft);
  return (
    <div className={`grid gap-2 rounded-md border p-3 text-sm ${workspace.surfaceSoft}`}>
      <div className="flex items-center justify-between gap-3">
        <span className={workspace.textSecondary}>{translate(locale, 'gitlabWorkspace.text65')}</span>
        <StatusBadge label={translate(locale, labelKey)} tone={tone} />
      </div>
      {tone === 'danger' ? (
        <div className="text-xs text-rose-500">{translate(locale, 'gitlabWorkspace.text210')}</div>
      ) : (
        <div className={`text-xs ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text69')}</div>
      )}
    </div>
  );
}

function DraftSummary({ draft, configs }: { draft: MergeRequestDraft; configs: GitLabConfig[] }) {
  const { theme, locale, workspace } = useWorkspaceView();
  const repository = configs.find(config => config.id === Number(draft.configId));
  const rows = [
    { labelKey: 'gitlabWorkspace.text56', value: repository && getConfigLabel(repository) },
    { labelKey: 'gitlabWorkspace.text74', value: draft.sourceBranch },
    { labelKey: 'gitlabWorkspace.text75', value: draft.targetBranch },
  ];
  return (
    <aside className={`rounded-md border p-5 ${workspace.surfaceSoft}`}>
      <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text71')}</SectionEyebrow>
      <div className={`mt-3 text-lg font-semibold ${workspace.textPrimary}`}>
        {draft.title || translate(locale, 'gitlabWorkspace.text72')}
      </div>
      <div className={`mt-2 text-sm leading-6 ${workspace.textSecondary}`}>
        {draft.description.trim() || translate(locale, 'gitlabWorkspace.text73')}
      </div>
      <div className="mt-5 space-y-2">
        {rows.map(({ labelKey, value }) => (
          <div
            key={labelKey}
            className={`flex items-center justify-between gap-3 rounded-md px-3 py-3 ${theme === 'dark' ? 'bg-slate-950/65' : 'bg-white/80'}`}
          >
            <span className={`text-xs font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
              {translate(locale, labelKey)}
            </span>
            <span className={`text-sm font-medium ${workspace.textPrimary}`}>{value || '-'}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
