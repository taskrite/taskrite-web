import React from 'react';
import clsx from 'clsx';
import AllInboxOutlinedIcon from '@/components/icons/material/AllInboxOutlined';
import AssignmentIndOutlinedIcon from '@/components/icons/material/AssignmentIndOutlined';
import PersonOutlineRoundedIcon from '@/components/icons/material/PersonOutlineRounded';
import MarkEmailUnreadOutlinedIcon from '@/components/icons/material/MarkEmailUnreadOutlined';
import HourglassEmptyRoundedIcon from '@/components/icons/material/HourglassEmptyRounded';
import TaskAltRoundedIcon from '@/components/icons/material/TaskAltRounded';
import InboxOutlinedIcon from '@/components/icons/material/InboxOutlined';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CustomerDeskSummary, CustomerDeskView, Theme } from '../types';
import { deskText } from '../utils/deskModel';
import { CompactSelect } from './DeskPrimitives';

const VIEWS: Array<{ id: CustomerDeskView; icon: React.ReactNode; count: (summary: CustomerDeskSummary) => number }> = [
  { id: 'open', icon: <InboxOutlinedIcon sx={{ fontSize: 18 }} />, count: s => s.open },
  { id: 'mine', icon: <PersonOutlineRoundedIcon sx={{ fontSize: 18 }} />, count: s => s.mine },
  { id: 'unassigned', icon: <AssignmentIndOutlinedIcon sx={{ fontSize: 18 }} />, count: s => s.unassigned },
  { id: 'needs-reply', icon: <MarkEmailUnreadOutlinedIcon sx={{ fontSize: 18 }} />, count: s => s.needsReply },
  {
    id: 'waiting-on-customer',
    icon: <HourglassEmptyRoundedIcon sx={{ fontSize: 18 }} />,
    count: s => s.waitingOnCustomer,
  },
  { id: 'resolved', icon: <TaskAltRoundedIcon sx={{ fontSize: 18 }} />, count: s => s.resolved },
  { id: 'all', icon: <AllInboxOutlinedIcon sx={{ fontSize: 18 }} />, count: s => s.all },
];

interface DeskViewsProps {
  theme: Theme;
  locale: string;
  view: CustomerDeskView;
  summary: CustomerDeskSummary | null;
  onChange: (view: CustomerDeskView) => void;
}

function Insight({
  theme,
  label,
  tone,
  children,
}: {
  theme: Theme;
  label: string;
  tone?: string;
  children: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="flex justify-between">
      <dt className={workspace.textSecondary}>{label}</dt>
      <dd className={clsx('font-semibold tabular-nums', tone ?? workspace.textPrimary)}>{children}</dd>
    </div>
  );
}

function Insights({ theme, locale, summary }: { theme: Theme; locale: string; summary: CustomerDeskSummary }) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string) => deskText(locale, key);
  return (
    <div className={clsx('mt-6 border-t px-2 pt-4', workspace.border)}>
      <p className={clsx('pb-2 text-[11px] font-semibold uppercase tracking-[0.14em]', workspace.textMuted)}>
        {t('insights')}
      </p>
      <dl className="space-y-2 text-[13px]">
        <Insight
          theme={theme}
          label={t('unreadTickets')}
          tone={summary.unread ? 'text-blue-600 dark:text-blue-300' : undefined}
        >
          {summary.unread}
        </Insight>
        <Insight
          theme={theme}
          label={t('criticalOpen')}
          tone={summary.criticalOpen ? 'text-red-600 dark:text-red-300' : undefined}
        >
          {summary.criticalOpen}
        </Insight>
        <Insight theme={theme} label={t('activeCustomers')}>
          {summary.activeCustomers} / {summary.customers}
        </Insight>
      </dl>
    </div>
  );
}

/** Views of the inbox as a side bar, on wide screens. */
export function DeskViewNav({ theme, locale, view, summary, onChange }: DeskViewsProps) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string) => deskText(locale, key);
  return (
    <nav
      aria-label={t('views')}
      className={clsx(
        'hidden min-h-0 flex-col overflow-y-auto border-r px-3 py-4 xl:flex',
        workspace.border,
        workspace.pageBg,
      )}
    >
      <p className={clsx('px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em]', workspace.textMuted)}>
        {t('views')}
      </p>
      <ul className="space-y-0.5">
        {VIEWS.map(item => {
          const active = item.id === view;
          const count = summary ? item.count(summary) : null;
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onChange(item.id)}
                className={clsx(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors',
                  active
                    ? theme === 'dark'
                      ? 'bg-slate-800 text-slate-100'
                      : 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                    : clsx(workspace.textSecondary, theme === 'dark' ? 'hover:bg-slate-900' : 'hover:bg-white/70'),
                )}
              >
                <span className={active ? 'text-blue-600 dark:text-blue-300' : workspace.textMuted}>{item.icon}</span>
                <span className="min-w-0 flex-1 truncate">{t(`view_${item.id}`)}</span>
                {count !== null ? (
                  <span className={clsx('text-xs tabular-nums', active ? 'font-semibold' : workspace.textMuted)}>
                    {count}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      {summary ? <Insights theme={theme} locale={locale} summary={summary} /> : null}
    </nav>
  );
}

/** The same views as a select, where there is no room for the side bar. */
export function DeskViewSelect({ theme, locale, view, summary, onChange }: DeskViewsProps) {
  const t = (key: string) => deskText(locale, key);
  return (
    <CompactSelect
      theme={theme}
      label={t('views')}
      value={view}
      onChange={value => onChange(value as CustomerDeskView)}
      className="w-full"
    >
      {VIEWS.map(item => (
        <option key={item.id} value={item.id}>
          {t(`view_${item.id}`)}
          {summary ? ` (${item.count(summary)})` : ''}
        </option>
      ))}
    </CompactSelect>
  );
}
