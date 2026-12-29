import React from 'react';
import { DialogNotificationRegion } from '../feedback/NotificationSurface';
import clsx from 'clsx';
import { Dialog, DialogPanel } from '@headlessui/react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { MetricStrip } from '../ui/WorkspaceUI';

type ThemeMode = 'light' | 'dark';

export function EnterprisePage({
  theme,
  className,
  children,
  scrollRef,
}: {
  theme: ThemeMode;
  className?: string;
  children: React.ReactNode;
  scrollRef?: React.Ref<HTMLDivElement>;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div ref={scrollRef} className={clsx('enterprise-shell w-full', workspace.pageBg, className)}>
      {children}
    </div>
  );
}

export type EnterprisePageMetric = {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
};

export function EnterprisePageFrame({
  theme,
  title,
  description,
  breadcrumb,
  icon,
  actions,
  meta,
  metrics,
  children,
  className,
  contentClassName,
  headerClassName,
  metricsClassName,
}: {
  theme: ThemeMode;
  title: React.ReactNode;
  description?: React.ReactNode;
  breadcrumb?: React.ReactNode[];
  icon?: React.ReactNode;
  actions?: PageHeaderAction[] | React.ReactNode;
  meta?: React.ReactNode;
  metrics?: EnterprisePageMetric[];
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  headerClassName?: string;
  metricsClassName?: string;
}) {
  const workspace = getWorkspaceStyles(theme);

  return (
    <EnterprisePage theme={theme} className={clsx('h-full overflow-y-auto px-4 py-4 sm:px-6 lg:px-8', className)}>
      <PageHeader
        theme={theme}
        flush
        title={title}
        description={description}
        breadcrumb={breadcrumb}
        icon={icon}
        actions={actions}
        meta={meta}
        className={headerClassName}
      />
      {metrics?.length ? (
        <MetricStrip theme={theme} items={metrics} className={clsx('mt-3', metricsClassName)} />
      ) : null}
      <div className={clsx('mt-4', workspace.textPrimary, contentClassName)}>{children}</div>
    </EnterprisePage>
  );
}

export type PageHeaderAction = {
  label: string;
  onClick?: () => void;
  href?: string;
  icon?: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
};

/** Breadcrumb line above a page title; also used by pages that draw their own heading. */
export function PageTrail({
  theme,
  items,
  className,
}: {
  theme: ThemeMode;
  items?: React.ReactNode[];
  className?: string;
}) {
  if (!items?.length) return null;
  const workspace = getWorkspaceStyles(theme);
  return (
    <div
      className={clsx('mb-1 flex min-w-0 items-center gap-1.5 text-[11px] font-medium', workspace.textMuted, className)}
    >
      {items.map((item, index) => (
        <React.Fragment key={index}>
          {index > 0 ? <span aria-hidden="true">/</span> : null}
          <span className="truncate">{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

export function PageHeader({
  theme,
  title,
  description,
  breadcrumb,
  icon,
  actions,
  meta,
  className,
  flush = false,
}: {
  theme: ThemeMode;
  title: React.ReactNode;
  description?: React.ReactNode;
  breadcrumb?: React.ReactNode[];
  icon?: React.ReactNode;
  actions?: PageHeaderAction[] | React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  const isActionList = Array.isArray(actions);

  const renderAction = (action: PageHeaderAction) => {
    const isPrimary = action.variant === 'primary';
    const isGhost = action.variant === 'ghost';
    const className = clsx(
      'inline-flex h-8 items-center gap-2 rounded-md border px-3 text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-50',
      isPrimary
        ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-500'
        : isGhost
          ? clsx('border-transparent', workspace.buttonGhost)
          : workspace.buttonSecondary,
    );

    if (action.href) {
      return (
        <a
          key={action.label}
          href={action.href}
          className={className}
          aria-disabled={action.disabled}
          aria-label={action.icon ? action.label : undefined}
        >
          {action.icon}
          <span className="page-header-action-label">{action.label}</span>
        </a>
      );
    }

    return (
      <button
        key={action.label}
        type="button"
        onClick={action.onClick}
        disabled={action.disabled}
        className={className}
        aria-label={action.icon ? action.label : undefined}
        title={action.label}
      >
        {action.icon}
        <span className="page-header-action-label">{action.label}</span>
      </button>
    );
  };

  return (
    <header
      className={clsx(
        'enterprise-page-header border-b py-3',
        flush ? 'px-0' : 'px-4 sm:px-6',
        workspace.border,
        workspace.pageBg,
        className,
      )}
    >
      <div className="flex min-h-[48px] flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <PageTrail theme={theme} items={breadcrumb} />
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            {icon ? (
              <span
                className={clsx('inline-flex h-7 w-7 items-center justify-center rounded-md border', workspace.badge)}
              >
                {icon}
              </span>
            ) : null}
            <h1
              className={clsx(
                'min-w-0 break-words text-[length:var(--tr-type-page-title)] font-semibold tracking-normal',
                workspace.textPrimary,
              )}
            >
              {title}
            </h1>
            {meta ? <div className="flex flex-wrap items-center gap-3 text-[13px]">{meta}</div> : null}
          </div>
          {description ? (
            <p className={clsx('mt-1 max-w-3xl text-[13px] leading-5', workspace.textSecondary)}>{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isActionList ? actions.map(renderAction) : actions}
          </div>
        ) : null}
      </div>
    </header>
  );
}

export function PageTabs({
  theme,
  tabs,
  activeId,
  onChange,
  className,
  flush = false,
  panelId,
  ariaLabel,
  trailing,
}: {
  theme: ThemeMode;
  tabs: Array<{ id: string; label: React.ReactNode; icon?: React.ReactNode; disabled?: boolean }>;
  activeId: string;
  onChange?: (id: string) => void;
  className?: string;
  flush?: boolean;
  panelId?: string;
  ariaLabel?: string;
  /** Controls shown at the right end of the tab row (for example saved views or a "more" menu). */
  trailing?: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);

  return (
    <div
      className={clsx(
        'border-b',
        flush ? 'px-0' : 'px-4 sm:px-6 lg:px-8',
        workspace.border,
        workspace.pageBg,
        trailing ? 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2' : null,
        className,
      )}
    >
      <div
        className={clsx(
          'flex gap-5 overflow-x-auto',
          panelId ? 'min-h-10 items-stretch' : 'h-10 items-center',
          trailing ? 'min-w-0' : null,
        )}
        role={panelId ? 'tablist' : undefined}
        aria-label={ariaLabel}
      >
        {tabs.map(tab => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role={panelId ? 'tab' : undefined}
              id={panelId ? `${panelId}-${tab.id}` : undefined}
              aria-controls={panelId}
              aria-selected={panelId ? active : undefined}
              aria-pressed={panelId ? undefined : active}
              tabIndex={panelId ? (active ? 0 : -1) : undefined}
              disabled={tab.disabled}
              onClick={() => onChange?.(tab.id)}
              onKeyDown={
                panelId
                  ? event => {
                      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
                      if (!keys.includes(event.key)) return;
                      const options = tabs.filter(option => !option.disabled);
                      const index = options.findIndex(option => option.id === tab.id);
                      const next =
                        event.key === 'Home'
                          ? 0
                          : event.key === 'End'
                            ? options.length - 1
                            : (index + (event.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
                      if (!options[next]) return;
                      event.preventDefault();
                      document.getElementById(`${panelId}-${options[next].id}`)?.focus();
                      onChange?.(options[next].id);
                    }
                  : undefined
              }
              className={clsx(
                'relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-50',
                panelId ? 'py-2' : 'h-full',
                active ? workspace.textPrimary : workspace.textSecondary,
              )}
            >
              {tab.icon}
              {tab.label}
              {active ? <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-500" /> : null}
            </button>
          );
        })}
      </div>
      {trailing ? <div className="flex shrink-0 items-center gap-2 py-1">{trailing}</div> : null}
    </div>
  );
}

export function EnterpriseCard({
  children,
  className,
}: {
  theme: ThemeMode;
  children: React.ReactNode;
  className?: string;
}) {
  return <section className={clsx('enterprise-surface overflow-hidden rounded-xl', className)}>{children}</section>;
}

export function EnterpriseToolbar({
  theme,
  title,
  subtitle,
  meta,
  actions,
  className,
}: {
  theme: ThemeMode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div
      className={clsx(
        'flex flex-col gap-3 border-b px-5 py-4 lg:flex-row lg:items-center lg:justify-between',
        workspace.border,
        className,
      )}
    >
      <div className="min-w-0">
        {title ? <h2 className={clsx('text-[15px] font-semibold', workspace.textPrimary)}>{title}</h2> : null}
        {subtitle ? <p className={clsx('mt-1 text-[13px]', workspace.textSecondary)}>{subtitle}</p> : null}
        {meta ? <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div> : null}
    </div>
  );
}

export function EnterpriseCardHeader({
  theme,
  title,
  subtitle,
  action,
  className,
}: {
  theme: ThemeMode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div
      className={clsx(
        'flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between',
        workspace.border,
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className={clsx('text-[15px] font-semibold', workspace.textPrimary)}>{title}</h2>
        {subtitle ? <p className={clsx('mt-1 text-[13px]', workspace.textSecondary)}>{subtitle}</p> : null}
      </div>
      {action ? <div className="flex items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function EnterpriseMetaPill({
  theme,
  children,
  accent = false,
}: {
  theme: ThemeMode;
  children: React.ReactNode;
  accent?: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold',
        accent ? workspace.badgeAccent : workspace.badge,
      )}
    >
      {children}
    </span>
  );
}

export function EnterpriseStatusBadge({
  theme,
  tone = 'neutral',
  children,
  dot,
  className,
}: {
  theme: ThemeMode;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'tr-status-badge inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold',
        theme === 'dark' && 'dark',
        `tr-status-badge--${tone}`,
        className,
      )}
      data-theme={theme}
      data-status-tone={tone}
    >
      {dot ? (
        <span aria-hidden="true" className={clsx('h-1.5 w-1.5 rounded-full', `tr-status-indicator--${tone}`)} />
      ) : null}
      {children}
    </span>
  );
}

export function EnterpriseModal({
  theme,
  open,
  onClose,
  children,
  className,
  overlayClassName,
  ariaLabel,
  busy = false,
  notificationFrameClassName,
}: {
  theme: ThemeMode;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  overlayClassName?: string;
  ariaLabel?: string;
  busy?: boolean;
  notificationFrameClassName?: string;
}) {
  const workspace = getWorkspaceStyles(theme);
  if (!open) return null;
  const panelClassName = clsx(
    'flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-xl border',
    workspace.modal,
    className,
  );
  const body = (
    <div className="enterprise-dialog-body min-h-0 overflow-y-auto overscroll-contain" aria-busy={busy || undefined}>
      {children}
    </div>
  );
  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      aria-label={ariaLabel}
      className={clsx(
        'fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm',
        overlayClassName,
      )}
    >
      <DialogPanel className={notificationFrameClassName ?? panelClassName}>
        {notificationFrameClassName ? <div className={panelClassName}>{body}</div> : body}
        <DialogNotificationRegion />
      </DialogPanel>
    </Dialog>
  );
}
