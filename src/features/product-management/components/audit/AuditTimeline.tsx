import UserAvatar from '@/components/ui/UserAvatar';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ProductAuditLogListItem } from '../../types';
import { labelEntity, labelSeverity, type AuditLogCopy } from '../../utils/auditLogCopy';
import {
  auditToneClass,
  buildAuditEventModel,
  eventTone,
  formatAuditDate,
  severityTone,
} from '../../utils/auditLogEvents';
import { AuditIcon } from './AuditIcon';

type Theme = 'light' | 'dark';

const SELECTED_ROW: Record<Theme, string> = { light: 'bg-slate-50', dark: 'bg-slate-800/55' };
const CONNECTOR_LINE: Record<Theme, string> = { light: 'bg-slate-200', dark: 'bg-slate-800' };

export function AuditTimeline({
  items,
  selectedId,
  departmentName,
  onOpen,
  copy,
  locale,
  theme,
}: {
  items: ProductAuditLogListItem[];
  selectedId: number | null;
  departmentName?: string;
  onOpen: (item: ProductAuditLogListItem) => void;
  copy: AuditLogCopy;
  locale: string;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);

  return (
    <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
      {items.map((item, index) => {
        const model = buildAuditEventModel(item, departmentName, copy);
        const selected = selectedId === item.id;
        const tone = eventTone(item);

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onOpen(item)}
            className={`group grid w-full grid-cols-[42px_1fr] gap-3 px-4 py-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 md:grid-cols-[42px_1fr_auto] ${selected ? SELECTED_ROW[theme] : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/35'}`}
          >
            <div className="relative flex justify-center">
              {index < items.length - 1 ? (
                <span className={`absolute top-9 h-[calc(100%+1rem)] w-px ${CONNECTOR_LINE[theme]}`} />
              ) : null}
              <span
                className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-xl border ${tone ? auditToneClass(tone, theme) : workspace.badgeAccent}`}
              >
                <AuditIcon name={model.icon} className="h-4 w-4" />
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm leading-6">
                <ActorInline
                  name={item.actorDisplayName}
                  profileImageUrl={item.actorAvatarUrl ?? item.actorProfileImageUrl ?? null}
                  theme={theme}
                />
                <span className={workspace.textSecondary}>{model.verb}</span>
                {model.target ? (
                  <TargetInline
                    name={model.target}
                    profileImageUrl={item.targetAvatarUrl ?? item.targetProfileImageUrl ?? null}
                    theme={theme}
                  />
                ) : null}
                {model.suffix ? <span className={workspace.textSecondary}>{model.suffix}</span> : null}
                {model.department ? (
                  <span className={`font-semibold ${workspace.textPrimary}`}>{model.department}</span>
                ) : null}
              </div>

              <div className={`mt-1 flex flex-wrap items-center gap-2 text-xs ${workspace.textSecondary}`}>
                <EntityBadge entityType={item.entityType} copy={copy} theme={theme} />
                <span>{formatAuditDate(item.createdAt, locale)}</span>
                {item.changedFieldCount > 0 ? <span>{copy.fieldChanged(item.changedFieldCount)}</span> : null}
                {item.correlationId ? (
                  <span className="max-w-[10rem] truncate">
                    {copy.correlationShort}: {item.correlationId}
                  </span>
                ) : null}
              </div>

              {item.description ? (
                <p className={`mt-2 line-clamp-2 text-xs ${workspace.textMuted}`}>{item.description}</p>
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 md:mt-0 md:justify-end">
              <SeverityBadge severity={item.severity} copy={copy} theme={theme} />
              <ResultBadge success={item.isSuccess} copy={copy} theme={theme} />
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full opacity-70 transition group-hover:opacity-100 ${workspace.buttonGhost}`}
                aria-hidden="true"
              >
                <AuditIcon name="chevron" className="h-4 w-4" />
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function ActorInline({
  name,
  profileImageUrl,
  theme,
}: {
  name: string;
  profileImageUrl?: string | null;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <UserAvatar displayName={name || 'User'} profileImageUrl={profileImageUrl} size="xs" isDark={theme === 'dark'} />
      <span className={`font-semibold ${workspace.textPrimary}`}>{name || 'User'}</span>
    </span>
  );
}

function TargetInline({
  name,
  profileImageUrl,
  theme,
}: {
  name: string;
  profileImageUrl?: string | null;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <UserAvatar
        displayName={name}
        profileImageUrl={profileImageUrl}
        size="xs"
        isDark={theme === 'dark'}
        className="h-5 w-5"
      />
      <span className={`font-semibold ${workspace.textPrimary}`}>{name}</span>
    </span>
  );
}

function EntityBadge({ entityType, copy, theme }: { entityType: string; copy: AuditLogCopy; theme: Theme }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${workspace.badge}`}
    >
      {labelEntity(entityType, copy)}
    </span>
  );
}

function SeverityBadge({ severity, copy, theme }: { severity: string; copy: AuditLogCopy; theme: Theme }) {
  const workspace = getWorkspaceStyles(theme);
  const tone = severityTone(severity);
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tone ? auditToneClass(tone, theme) : workspace.badge}`}
    >
      <AuditIcon name={severity === 'Critical' ? 'warning' : 'info'} className="h-3.5 w-3.5" />
      {labelSeverity(severity, copy)}
    </span>
  );
}

function ResultBadge({ success, copy, theme }: { success: boolean; copy: AuditLogCopy; theme: Theme }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${auditToneClass(success ? 'success' : 'danger', theme)}`}
    >
      <AuditIcon name={success ? 'success' : 'failed'} className="h-3.5 w-3.5" />
      {success ? copy.success : copy.failed}
    </span>
  );
}
