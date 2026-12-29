import { foldCase } from '@/lib/format/localeFormatting';
import React from 'react';
import clsx from 'clsx';
import SearchRoundedIcon from '@/components/icons/material/SearchRounded';
import CloseRoundedIcon from '@/components/icons/material/CloseRounded';
import EditOutlinedIcon from '@/components/icons/material/EditOutlined';
import ContentCopyRoundedIcon from '@/components/icons/material/ContentCopyRounded';
import MailOutlineRoundedIcon from '@/components/icons/material/MailOutlineRounded';
import LockResetRoundedIcon from '@/components/icons/material/LockResetRounded';
import PeopleAltOutlinedIcon from '@/components/icons/material/PeopleAltOutlined';
import ForumOutlinedIcon from '@/components/icons/material/ForumOutlined';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CustomerTicketCustomer, Theme } from '../types';
import { deskText, formatDateTime, formatRelative } from '../utils/deskModel';
import { EmptyPanel, IconButton, InitialsAvatar, SkeletonRows } from './DeskPrimitives';

export interface DeskCustomersProps {
  theme: Theme;
  locale: string;
  customers: CustomerTicketCustomer[];
  loading: boolean;
  error: boolean;
  selectedId: number | null;
  portalLink: { customerId: number; url: string } | null;
  onSelect: (customerId: number | null) => void;
  onRetry: () => void;
  onCreate: () => void;
  onEdit: (customer: CustomerTicketCustomer) => void;
  onViewTickets: (customer: CustomerTicketCustomer) => void;
  onGenerateLink: (customer: CustomerTicketCustomer) => Promise<void>;
  onEmailLink: (customer: CustomerTicketCustomer, url: string) => Promise<void>;
  onToggleActive: (customer: CustomerTicketCustomer, isActive: boolean) => Promise<void>;
  onCopy: (value: string) => void;
}

export function DeskCustomers(props: DeskCustomersProps) {
  const { theme, locale, customers } = props;
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => deskText(locale, key, params);
  const [search, setSearch] = React.useState('');
  const [showInactive, setShowInactive] = React.useState(true);
  const [confirm, setConfirm] = React.useState<'link' | 'deactivate' | null>(null);

  const visible = React.useMemo(() => {
    const term = foldCase(search.trim());
    return customers.filter(
      customer =>
        (showInactive || customer.isActive) &&
        (!term ||
          foldCase(customer.companyName).includes(term) ||
          foldCase(customer.contactName).includes(term) ||
          foldCase(customer.contactEmail).includes(term)),
    );
  }, [customers, search, showInactive]);

  const selected = customers.find(customer => customer.id === props.selectedId) ?? null;
  const link = selected && props.portalLink?.customerId === selected.id ? props.portalLink.url : null;

  return (
    <div className={clsx('grid min-h-0 flex-1', selected ? 'lg:grid-cols-[minmax(0,1fr)_400px]' : 'grid-cols-1')}>
      <section className={clsx('flex min-h-0 flex-col', selected && 'hidden lg:flex')}>
        <div
          className={clsx(
            'flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:px-6',
            workspace.border,
            workspace.pageAltBg,
          )}
        >
          <div className="min-w-0 flex-1">
            <h2 className={clsx('text-[15px] font-semibold', workspace.textPrimary)}>{t('customersTitle')}</h2>
            <p className={clsx('text-[13px]', workspace.textSecondary)}>{t('customersSubtitle')}</p>
          </div>
          <div className="relative w-full sm:w-72">
            <SearchRoundedIcon
              aria-hidden="true"
              className={clsx('pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2', workspace.textMuted)}
              sx={{ fontSize: 18 }}
            />
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder={t('searchCustomers')}
              aria-label={t('searchCustomers')}
              className={clsx('h-9 w-full rounded-lg border pl-8 pr-3 text-[13px] outline-none', workspace.input)}
            />
          </div>
          <label
            className={clsx('inline-flex shrink-0 cursor-pointer items-center gap-2 text-[13px]', workspace.textLabel)}
          >
            <input
              type="checkbox"
              checked={showInactive}
              onChange={event => setShowInactive(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            {t('showInactive')}
          </label>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {props.loading ? (
            <SkeletonRows theme={theme} rows={8} />
          ) : props.error ? (
            <EmptyPanel
              theme={theme}
              title={t('loadFailed')}
              action={
                <EnterpriseButton theme={theme} size="compact" onClick={props.onRetry}>
                  {t('retry')}
                </EnterpriseButton>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyPanel
              theme={theme}
              icon={<PeopleAltOutlinedIcon sx={{ fontSize: 22 }} />}
              title={customers.length ? t('noCustomersSearch') : t('noCustomersTitle')}
              description={customers.length ? undefined : t('noCustomersHint')}
              action={
                customers.length ? undefined : (
                  <EnterpriseButton theme={theme} variant="primary" size="compact" onClick={props.onCreate}>
                    {t('addCustomer')}
                  </EnterpriseButton>
                )
              }
            />
          ) : (
            <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
              <thead
                className={clsx(
                  'sticky top-0 z-10 border-b text-[11px] font-semibold uppercase tracking-[0.08em]',
                  workspace.tableHeader,
                )}
              >
                <tr>
                  <th scope="col" className="px-6 py-2.5">
                    {t('colCompany')}
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    {t('colContact')}
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    {t('colRequests')}
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    {t('colLastActivity')}
                  </th>
                  <th scope="col" className="px-3 py-2.5 pr-6">
                    {t('colStatus')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map(customer => {
                  const active = customer.id === props.selectedId;
                  return (
                    <tr
                      key={customer.id}
                      tabIndex={0}
                      aria-selected={active}
                      onClick={() => props.onSelect(customer.id)}
                      onKeyDown={event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          props.onSelect(customer.id);
                        }
                      }}
                      className={clsx(
                        'cursor-pointer border-b outline-none transition-colors focus-visible:bg-blue-500/5',
                        workspace.border,
                        active
                          ? theme === 'dark'
                            ? 'bg-blue-500/10'
                            : 'bg-blue-50/70'
                          : theme === 'dark'
                            ? 'hover:bg-slate-800/50'
                            : 'hover:bg-slate-50',
                        !customer.isActive && 'opacity-70',
                      )}
                    >
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-3">
                          <InitialsAvatar name={customer.companyName} square size="sm" />
                          <span className={clsx('truncate font-semibold', workspace.textPrimary)}>
                            {customer.companyName}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <p className={clsx('truncate font-medium', workspace.textPrimary)}>{customer.contactName}</p>
                        <p className={clsx('truncate text-xs', workspace.textSecondary)}>{customer.contactEmail}</p>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <EnterpriseStatusBadge theme={theme} tone={customer.openTicketCount ? 'warning' : 'neutral'}>
                            {t('openCount', { count: customer.openTicketCount })}
                          </EnterpriseStatusBadge>
                          <span className={clsx('self-center text-xs', workspace.textMuted)}>
                            {t('totalCount', { count: customer.totalTicketCount })}
                          </span>
                        </div>
                      </td>
                      <td
                        className={clsx('px-3 py-3 text-xs', workspace.textSecondary)}
                        title={formatDateTime(locale, customer.lastMessageAt || customer.createdAt)}
                      >
                        {formatRelative(locale, customer.lastMessageAt || customer.createdAt)}
                      </td>
                      <td className="px-3 py-3 pr-6">
                        <EnterpriseStatusBadge theme={theme} tone={customer.isActive ? 'success' : 'neutral'} dot>
                          {customer.isActive ? t('active') : t('inactive')}
                        </EnterpriseStatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {selected ? (
        <aside
          aria-label={t('customerDetails')}
          className={clsx('flex min-h-0 flex-col overflow-y-auto border-l', workspace.border, workspace.pageAltBg)}
        >
          <div className={clsx('flex items-start gap-3 border-b px-5 py-4', workspace.border)}>
            <InitialsAvatar name={selected.companyName} square size="lg" />
            <div className="min-w-0 flex-1">
              <p className={clsx('text-[11px] font-semibold uppercase tracking-[0.14em]', workspace.textMuted)}>
                {t('customerDetails')}
              </p>
              <h3 className={clsx('mt-0.5 break-words text-base font-semibold', workspace.textPrimary)}>
                {selected.companyName}
              </h3>
              <div className="mt-1.5">
                <EnterpriseStatusBadge theme={theme} tone={selected.isActive ? 'success' : 'neutral'} dot>
                  {selected.isActive ? t('active') : t('inactive')}
                </EnterpriseStatusBadge>
              </div>
            </div>
            <IconButton theme={theme} label={t('close')} onClick={() => props.onSelect(null)}>
              <CloseRoundedIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </div>

          <div className="flex gap-2 px-5 pt-4">
            <EnterpriseButton theme={theme} size="compact" onClick={() => props.onEdit(selected)}>
              <EditOutlinedIcon sx={{ fontSize: 15 }} />
              {t('edit')}
            </EnterpriseButton>
            <EnterpriseButton theme={theme} size="compact" onClick={() => props.onViewTickets(selected)}>
              <ForumOutlinedIcon sx={{ fontSize: 15 }} />
              {t('viewTickets')}
            </EnterpriseButton>
          </div>

          <div className="grid grid-cols-3 gap-2 px-5 pt-4">
            {[
              [t('openTickets'), String(selected.openTicketCount)],
              [t('totalTickets'), String(selected.totalTicketCount)],
              [t('lastActivity'), formatRelative(locale, selected.lastMessageAt || selected.createdAt)],
            ].map(([label, value]) => (
              <div key={label} className={clsx('rounded-lg border px-3 py-2.5', workspace.border)}>
                <p className={clsx('text-[11px]', workspace.textMuted)}>{label}</p>
                <p className={clsx('mt-0.5 truncate text-sm font-semibold tabular-nums', workspace.textPrimary)}>
                  {value}
                </p>
              </div>
            ))}
          </div>

          <dl className="space-y-3 px-5 pt-5 text-[13px]">
            <div>
              <dt className={workspace.textMuted}>{t('contactName')}</dt>
              <dd className={clsx('mt-0.5 font-medium', workspace.textPrimary)}>{selected.contactName}</dd>
            </div>
            <div>
              <dt className={workspace.textMuted}>{t('contactEmail')}</dt>
              <dd className="mt-0.5 flex items-center gap-1">
                <a
                  href={`mailto:${selected.contactEmail}`}
                  className="truncate font-medium text-blue-600 hover:underline dark:text-blue-300"
                >
                  {selected.contactEmail}
                </a>
                <IconButton
                  theme={theme}
                  label={t('copyEmail')}
                  onClick={() => props.onCopy(selected.contactEmail)}
                  className="h-6 w-6"
                >
                  <ContentCopyRoundedIcon sx={{ fontSize: 13 }} />
                </IconButton>
              </dd>
            </div>
            {selected.contactPhone ? (
              <div>
                <dt className={workspace.textMuted}>{t('contactPhone')}</dt>
                <dd className={clsx('mt-0.5 font-medium', workspace.textPrimary)}>{selected.contactPhone}</dd>
              </div>
            ) : null}
            {selected.notes ? (
              <div>
                <dt className={workspace.textMuted}>{t('customerNotes')}</dt>
                <dd className={clsx('mt-0.5 whitespace-pre-wrap', workspace.textBodyMuted)}>{selected.notes}</dd>
              </div>
            ) : null}
            <div>
              <dt className={workspace.textMuted}>{t('createdAt')}</dt>
              <dd className={clsx('mt-0.5', workspace.textPrimary)}>{formatDateTime(locale, selected.createdAt)}</dd>
            </div>
          </dl>

          <section className={clsx('mx-5 mt-5 rounded-xl border p-4', workspace.border)}>
            <h4 className={clsx('text-sm font-semibold', workspace.textPrimary)}>{t('portalAccess')}</h4>
            <p className={clsx('mt-1 text-[13px] leading-5', workspace.textSecondary)}>{t('portalAccessHint')}</p>
            {link ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{t('linkReady')}</p>
                <code
                  className={clsx(
                    'block break-all rounded-lg border p-2.5 text-xs',
                    workspace.border,
                    theme === 'dark' ? 'bg-slate-950 text-slate-200' : 'bg-slate-50 text-slate-700',
                  )}
                >
                  {link}
                </code>
                <div className="flex flex-wrap gap-2">
                  <EnterpriseButton theme={theme} size="compact" onClick={() => props.onCopy(link)}>
                    <ContentCopyRoundedIcon sx={{ fontSize: 14 }} />
                    {t('copyLink')}
                  </EnterpriseButton>
                  <EnterpriseButton theme={theme} size="compact" onClick={() => props.onEmailLink(selected, link)}>
                    <MailOutlineRoundedIcon sx={{ fontSize: 15 }} />
                    {t('emailLink')}
                  </EnterpriseButton>
                </div>
              </div>
            ) : (
              <EnterpriseButton
                theme={theme}
                size="compact"
                className="mt-3"
                disabled={!selected.isActive}
                onClick={() => setConfirm('link')}
              >
                <LockResetRoundedIcon sx={{ fontSize: 15 }} />
                {t('generateLink')}
              </EnterpriseButton>
            )}
          </section>

          <div className="px-5 py-5">
            {selected.isActive ? (
              <EnterpriseButton
                theme={theme}
                size="compact"
                variant="ghost"
                className="text-red-600 dark:text-red-300"
                onClick={() => setConfirm('deactivate')}
              >
                {t('deactivate')}
              </EnterpriseButton>
            ) : (
              <EnterpriseButton theme={theme} size="compact" onClick={() => props.onToggleActive(selected, true)}>
                {t('activate')}
              </EnterpriseButton>
            )}
          </div>
        </aside>
      ) : null}

      <ConfirmationDialog
        open={confirm === 'link' && Boolean(selected)}
        theme={theme}
        title={t('generateLinkConfirmTitle')}
        description={t('generateLinkConfirmBody')}
        objectName={selected?.companyName}
        confirmLabel={t('generateLinkConfirm')}
        destructive={false}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          if (selected) await props.onGenerateLink(selected);
        }}
      />
      <ConfirmationDialog
        open={confirm === 'deactivate' && Boolean(selected)}
        theme={theme}
        title={t('deactivateConfirmTitle')}
        description={t('deactivateConfirmBody')}
        objectName={selected?.companyName}
        confirmLabel={t('deactivate')}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          if (selected) await props.onToggleActive(selected, false);
        }}
      />
    </div>
  );
}
