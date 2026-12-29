import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ProductAuditLogDetail } from '../../types';
import { labelEntity, labelField, type AuditLogCopy } from '../../utils/auditLogCopy';
import {
  buildAuditDiffs,
  buildAuditEventModel,
  buildAuditMetadataRows,
  formatAuditDate,
  parseUserAgent,
  type AuditDiff,
  type AuditIconName,
  type AuditInfoRow,
} from '../../utils/auditLogEvents';
import { ProductDrawerPanel } from '../ProductDrawerPanel';
import { AuditIcon } from './AuditIcon';
import { AuditErrorState, AuditSkeleton } from './AuditStates';

type Theme = 'light' | 'dark';

type DiffTone = 'neutral' | 'positive' | 'danger';

const DIFF_TONES: Record<DiffTone, Record<Theme, string>> = {
  neutral: {
    light: 'border-slate-200 bg-white text-slate-700',
    dark: 'border-slate-800 bg-slate-950 text-slate-300',
  },
  positive: {
    light: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dark: 'border-emerald-500/15 bg-emerald-950/20 text-emerald-200',
  },
  danger: {
    light: 'border-red-200 bg-red-50 text-red-800',
    dark: 'border-red-500/15 bg-red-950/20 text-red-200',
  },
};

export function AuditDetailDrawer({
  selected,
  detailLoading,
  detailError,
  departmentName,
  onClose,
  onRetry,
  copy,
  locale,
  theme,
}: {
  selected: ProductAuditLogDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  departmentName?: string;
  onClose: () => void;
  onRetry: () => void;
  copy: AuditLogCopy;
  locale: string;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);
  const [rawOpen, setRawOpen] = React.useState(false);
  const [contextOpen, setContextOpen] = React.useState(false);
  const model = selected ? buildAuditEventModel(selected, departmentName, copy) : null;
  const diffs = selected ? buildAuditDiffs(selected, copy) : [];
  const metadata = selected ? buildAuditMetadataRows(selected, departmentName, copy) : [];

  return (
    <ProductDrawerPanel
      open
      wide
      theme={theme}
      title={copy.auditDetail}
      subtitle={model?.title ?? copy.loadingDetail}
      closeLabel={copy.close}
      onClose={onClose}
    >
      {detailLoading && !selected ? <AuditSkeleton theme={theme} /> : null}
      {detailError ? (
        <AuditErrorState message={detailError} onRetry={onRetry} copy={copy} theme={theme} compact />
      ) : null}

      {selected && model ? (
        <div className="space-y-5">
          <section>
            <h3 className={`text-sm font-semibold ${workspace.textPrimary}`}>{copy.eventSummary}</h3>
            <p className={`mt-2 text-sm leading-6 ${workspace.textSecondary}`}>
              <span className={workspace.textPrimary}>{selected.actorDisplayName}</span> {model.verb}{' '}
              {model.target ? <span className={workspace.textPrimary}>{model.target}</span> : null} {model.suffix}{' '}
              {model.department ? <span className={workspace.textPrimary}>{model.department}</span> : null}.
            </p>
            <InfoGrid
              rows={[
                [copy.auditId, String(selected.id), true],
                [copy.actor, selected.actorDisplayName],
                [copy.target, selected.targetDisplayName || copy.none],
                [copy.entity, labelEntity(selected.entityType, copy)],
                [copy.department, selected.entityDisplayName || departmentName || copy.none],
                [copy.created, formatAuditDate(selected.createdAt, locale)],
              ]}
              theme={theme}
            />
          </section>

          <section>
            <h3 className={`text-sm font-semibold ${workspace.textPrimary}`}>{copy.changes}</h3>
            <AuditDiffViewer diffs={diffs} copy={copy} theme={theme} />
          </section>

          {metadata.length > 0 ? (
            <section>
              <h3 className={`text-sm font-semibold ${workspace.textPrimary}`}>{copy.entityContext}</h3>
              <KeyValueGrid rows={metadata} theme={theme} />
            </section>
          ) : null}

          <Accordion
            title={copy.requestContext}
            open={contextOpen}
            setOpen={setContextOpen}
            icon="activity"
            theme={theme}
          >
            <RequestContext selected={selected} copy={copy} theme={theme} />
          </Accordion>

          <Accordion title={copy.rawData} open={rawOpen} setOpen={setRawOpen} icon="code" theme={theme}>
            <RawData selected={selected} />
          </Accordion>
        </div>
      ) : null}
    </ProductDrawerPanel>
  );
}

function InfoGrid({ rows, theme }: { rows: AuditInfoRow[]; theme: Theme }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <dl className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
      {rows.map(([label, value, canCopy]) => (
        <div key={label} className="min-w-0">
          <dt className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${workspace.textMuted}`}>{label}</dt>
          <dd className={`mt-1 flex min-w-0 items-center gap-2 text-sm ${workspace.textPrimary}`}>
            <span className="truncate">{value}</span>
            {canCopy ? <CopyButton value={value} theme={theme} /> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function KeyValueGrid({ rows, theme }: { rows: AuditInfoRow[]; theme: Theme }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`mt-3 grid gap-2 rounded-[16px] border p-3 sm:grid-cols-2 ${workspace.surfaceSoft}`}>
      {rows.map(([label, value, canCopy]) => (
        <div key={label} className="min-w-0">
          <div className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${workspace.textMuted}`}>{label}</div>
          <div className={`mt-1 flex min-w-0 items-center gap-2 text-sm ${workspace.textPrimary}`}>
            <span className="truncate">{value}</span>
            {canCopy ? <CopyButton value={value} theme={theme} /> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function AuditDiffViewer({ diffs, copy, theme }: { diffs: AuditDiff[]; copy: AuditLogCopy; theme: Theme }) {
  const workspace = getWorkspaceStyles(theme);
  if (diffs.length === 0) {
    return (
      <div
        className={`mt-3 rounded-[16px] border border-dashed p-4 text-sm ${workspace.border} ${workspace.textSecondary}`}
      >
        {copy.noFieldChanges}
      </div>
    );
  }

  return (
    <div className={`mt-3 overflow-hidden rounded-[16px] border ${workspace.surfaceSoft}`}>
      {diffs.map(diff => (
        <div
          key={diff.field}
          className={`grid gap-2 border-b px-3 py-3 last:border-b-0 sm:grid-cols-[160px_1fr] ${workspace.border}`}
        >
          <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{labelField(diff.field, copy)}</div>
          <div className="min-w-0">
            <DiffContent diff={diff} copy={copy} theme={theme} />
          </div>
        </div>
      ))}
    </div>
  );
}

function DiffContent({ diff, copy, theme }: { diff: AuditDiff; copy: AuditLogCopy; theme: Theme }) {
  const workspace = getWorkspaceStyles(theme);
  if (diff.type === 'added') return <DiffValue label={copy.added} value={diff.after} tone="positive" theme={theme} />;
  if (diff.type === 'removed')
    return <DiffValue label={copy.removed} value={diff.before} tone="danger" theme={theme} />;
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
      <DiffValue label={copy.before} value={diff.before} tone="neutral" theme={theme} />
      <span className={`hidden text-xs sm:block ${workspace.textMuted}`}>to</span>
      <DiffValue label={copy.after} value={diff.after} tone="positive" theme={theme} />
    </div>
  );
}

function DiffValue({ label, value, tone, theme }: { label: string; value: string; tone: DiffTone; theme: Theme }) {
  return (
    <div className={`min-w-0 rounded-xl border px-3 py-2 ${DIFF_TONES[tone][theme]}`}>
      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] opacity-70">{label}</div>
      <div className="mt-1 truncate text-sm">{value || '-'}</div>
    </div>
  );
}

function Accordion({
  title,
  open,
  setOpen,
  icon,
  children,
  theme,
}: {
  title: string;
  open: boolean;
  setOpen: (open: boolean) => void;
  icon: AuditIconName;
  children: React.ReactNode;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <section className={`rounded-[16px] border ${workspace.surfaceSoft}`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left"
      >
        <span className={`inline-flex items-center gap-2 text-sm font-semibold ${workspace.textPrimary}`}>
          <AuditIcon name={icon} className="h-4 w-4" />
          {title}
        </span>
        <AuditIcon name="chevron" className={`h-4 w-4 transition ${open ? 'rotate-90' : ''}`} />
      </button>
      {open ? <div className={`border-t p-3 ${workspace.border}`}>{children}</div> : null}
    </section>
  );
}

function RequestContext({
  selected,
  copy,
  theme,
}: {
  selected: ProductAuditLogDetail;
  copy: AuditLogCopy;
  theme: Theme;
}) {
  const parsed = parseUserAgent(selected.userAgent);
  return (
    <KeyValueGrid
      rows={[
        [copy.ipAddress, selected.ipAddress || copy.none],
        [copy.browser, parsed.browser || copy.none],
        [copy.device, parsed.device || copy.none],
        [copy.userAgent, selected.userAgent || copy.none],
        [copy.requestId, selected.requestId || copy.none, Boolean(selected.requestId)],
        [copy.correlationId, selected.correlationId || copy.none, Boolean(selected.correlationId)],
        [copy.source, selected.source || 'Backend'],
      ]}
      theme={theme}
    />
  );
}

function RawData({ selected }: { selected: ProductAuditLogDetail }) {
  const raw = {
    oldValues: selected.oldValues,
    newValues: selected.newValues,
    changedFields: selected.changedFields,
    metadata: selected.metadata,
    failureReason: selected.failureReason,
  };
  return (
    <pre
      className={`max-h-80 overflow-auto rounded-xl p-3 text-xs leading-5 bg-tr-surface-muted text-tr-text-secondary`}
    >
      {JSON.stringify(raw, null, 2)}
    </pre>
  );
}

function CopyButton({ value, theme }: { value: string; theme: Theme }) {
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <button
      type="button"
      onClick={event => {
        event.stopPropagation();
        void navigator.clipboard?.writeText(value);
      }}
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-70 transition hover:opacity-100 ${workspace.buttonGhost}`}
      aria-label={t('common.copy')}
    >
      <AuditIcon name="copy" className="h-3.5 w-3.5" />
    </button>
  );
}
