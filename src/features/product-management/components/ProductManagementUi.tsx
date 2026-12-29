import { formatDay } from '@/lib/format/businessTime';
import { hasProductKey, productKeyFor } from '@/lib/format/productKeys';
import { translate } from '@/i18n';
import { ProductIcon } from './ProductIcon';
import { ProductManagerIdentity } from './ProductManagerIdentity';
import AuthenticatedImage from '@/components/ui/AuthenticatedImage';
import { getDateLocale } from '@/lib/format/localeFormatting';
import React from 'react';
import { Link } from 'react-router-dom';

import { EnterpriseMetaPill, EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { Product, TeamInvitation } from '../types';
import type { ProductOpsSignal } from '../utils/productManagementViewModel';
import { productRoleLabel } from '../utils/productRoleLabel';

export function ProductDetailSkeleton({ theme }: { theme: 'light' | 'dark' }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="space-y-4">
      <div className={`h-12 animate-pulse rounded-lg border ${workspace.surfaceSoft}`} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map(item => (
          <div key={item} className={`h-20 animate-pulse rounded-lg border ${workspace.surfaceSoft}`} />
        ))}
      </div>
      <div className={`h-24 animate-pulse rounded-lg border ${workspace.surfaceSoft}`} />
    </div>
  );
}

export function InvitationDrawerList({
  theme,
  locale,
  loading,
  invitations,
  emptyTitle,
  emptyDescription,
  copy,
  onAccept,
  onReject,
  inviterName,
}: {
  theme: 'light' | 'dark';
  locale: string;
  loading: boolean;
  invitations: TeamInvitation[];
  /** Resolves the inviter's display name; the API only sends the inviter's username. */
  inviterName?: (invitation: TeamInvitation) => string | undefined;
  emptyTitle: string;
  emptyDescription: string;
  copy: Record<string, string>;
  onAccept: (id: number) => void;
  onReject: (id: number) => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  if (loading) {
    return <ProductDetailSkeleton theme={theme} />;
  }
  if (invitations.length === 0) {
    return <EmptyStateCard theme={theme} title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className="space-y-3">
      {invitations.map(invitation => (
        <div key={invitation.id} className={`rounded-lg border p-3 ${workspace.surfaceSoft}`}>
          <div className="flex items-start gap-3">
            <AvatarBadge theme={theme} value={invitation.productName || 'P'} tone="amber" square />
            <div className="min-w-0 flex-1">
              <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>
                {invitation.productName || invitation.invitedUserEmail}
              </div>
              <div className={`mt-1 text-xs ${workspace.textSecondary}`}>{invitation.invitedUserEmail}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${rolePillClass(invitation.roleName, theme)}`}
                >
                  {productRoleLabel(invitation.roleName, locale)}
                </span>
                <EnterpriseMetaPill
                  theme={theme}
                >{`${copy.invitedBy}: ${inviterName?.(invitation) || invitation.invitedBy || '-'}`}</EnterpriseMetaPill>
                <EnterpriseMetaPill theme={theme}>{formatDate(invitation.invitedDate, locale)}</EnterpriseMetaPill>
              </div>
            </div>
          </div>
          {Number(invitation.status) === 0 ? (
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => onReject(invitation.id)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${workspace.buttonSecondary}`}
              >
                {copy.reject}
              </button>
              <button
                type="button"
                onClick={() => onAccept(invitation.id)}
                className="tr-button-primary rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
              >
                {copy.accept}
              </button>
            </div>
          ) : (
            <div className="mt-3">
              <EnterpriseStatusBadge theme={theme} tone={Number(invitation.status) === 1 ? 'success' : 'danger'}>
                {Number(invitation.status) === 1 ? copy.accepted : copy.rejected}
              </EnterpriseStatusBadge>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function ProductListCard({
  theme,
  locale,
  product,
  signal,
  selected = false,
  onClick,
  onAddDescription,
  href,
  copy,
}: {
  theme: 'light' | 'dark';
  locale: string;
  product: Product;
  signal: ProductOpsSignal;
  selected?: boolean;
  onClick?: () => void;
  onAddDescription?: () => void;
  href: string;
  copy: {
    owner: string;
    integrations: string;
    active: string;
    inactive: string;
  };
}) {
  return (
    <article className="pm-product-card">
      <Link to={href} onClick={onClick} aria-current={selected ? 'true' : undefined} className="pm-card-link">
        <div className="pm-card-top">
          <AvatarBadge theme={theme} value={product.name} imageUrl={product.productImageUrl} tone="blue" square />
          <EnterpriseStatusBadge theme={theme} tone={product.status === 'active' ? 'success' : 'neutral'} dot>
            {product.status === 'active' ? copy.active : copy.inactive}
          </EnterpriseStatusBadge>
        </div>
        <h2 className="pm-card-title">{product.name}</h2>
        <div className="pm-card-account">
          {product.accountName && product.accountName.trim() !== product.name.trim() ? product.accountName + ' · ' : ''}
          {hasProductKey(product.id) ? productKeyFor(product.id) : `#${product.id}`}
        </div>
        <p className="pm-card-description">
          {product.description || (locale === 'tr' ? 'Henüz ürün açıklaması eklenmedi.' : 'No description added yet.')}
        </p>
        <div className="pm-card-manager">
          <ProductManagerIdentity product={product} theme={theme} label={copy.owner} />
        </div>
        <div className="pm-card-footer">
          <span>
            <ProductIcon name="members" />
            {translate(
              locale,
              (product.teamSize || 0) === 1 ? 'ui.productCard.memberCountOne' : 'ui.productCard.memberCount',
              { count: product.teamSize || 0 },
            )}
          </span>
          <span>
            <ProductIcon name="integrations" />
            {signal.gitlabLoaded
              ? translate(
                  locale,
                  signal.gitlabConnections === 1
                    ? 'ui.productCard.integrationCountOne'
                    : 'ui.productCard.integrationCount',
                  { count: signal.gitlabConnections },
                )
              : `— ${copy.integrations}`}
          </span>
          <span>
            {locale === 'tr' ? 'Ürüne git' : 'Open product'} <ProductIcon name="arrow" className="pm-card-arrow" />
          </span>
        </div>
      </Link>
      {!product.description.trim() && onAddDescription && (
        <button type="button" className="pm-text-button pm-card-description-action" onClick={onAddDescription}>
          {locale === 'tr' ? 'Açıklama ekle' : 'Add description'}
        </button>
      )}
    </article>
  );
}

export function SectionIntro({ title, subtitle, theme }: { title: string; subtitle: string; theme: 'light' | 'dark' }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="space-y-1">
      <h3 className={`text-base font-semibold tracking-[-0.02em] ${workspace.textPrimary}`}>{title}</h3>
      <p className={`text-sm leading-6 ${workspace.textSecondary}`}>{subtitle}</p>
    </div>
  );
}

export function InfoTile({ theme, label, value }: { theme: 'light' | 'dark'; label: string; value: React.ReactNode }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`admin-info-field rounded-md border p-3 ${workspace.surfaceSoft}`}>
      <div className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>{label}</div>
      <div className={`mt-2 text-sm font-semibold ${workspace.textPrimary}`}>{value || '-'}</div>
    </div>
  );
}

export function EmptyStateCard({
  theme,
  title,
  description,
  actionLabel,
  onAction,
}: {
  theme: 'light' | 'dark';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`rounded-xl border border-dashed p-6 text-center ${workspace.border}`}>
      <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{title}</div>
      <div className={`mt-2 text-sm leading-6 ${workspace.textSecondary}`}>{description}</div>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="tr-button-primary mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function OperationalNote({ theme, title, body }: { theme: 'light' | 'dark'; title: string; body: string }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`rounded-xl border border-dashed p-4 ${workspace.border}`}>
      <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{title}</div>
      <div className={`mt-1 text-sm leading-6 ${workspace.textSecondary}`}>{body}</div>
    </div>
  );
}

export function AvatarBadge({
  value,
  imageUrl,
  tone,
  square = false,
}: {
  theme: 'light' | 'dark';
  value: string;
  imageUrl?: string | null;
  tone: 'blue' | 'amber';
  square?: boolean;
}) {
  const className = imageUrl
    ? 'bg-transparent'
    : tone === 'blue'
      ? 'bg-blue-600 text-white'
      : 'bg-amber-500 text-white';
  return (
    <div
      className={`${square ? 'rounded-xl' : 'rounded-full'} flex h-10 w-10 items-center justify-center overflow-hidden text-sm font-bold ${className}`}
    >
      {imageUrl ? (
        <AuthenticatedImage
          src={imageUrl}
          alt={value || 'Product'}
          className="h-full w-full object-contain"
          fallback={
            <span
              className={`flex h-full w-full items-center justify-center text-white ${tone === 'blue' ? 'bg-blue-600' : 'bg-amber-500'}`}
            >
              {(value || '?').trim().charAt(0).toUpperCase()}
            </span>
          }
        />
      ) : (
        (value || '?').trim().charAt(0).toUpperCase()
      )}
    </div>
  );
}

type PillColors = { light: string; dark: string };

/** First match wins, so "Frontend Manager" is coloured as frontend. */
const ROLE_PILL_COLORS: ReadonlyArray<{ keywords: readonly string[]; colors: PillColors }> = [
  {
    keywords: ['frontend', 'ui/ux', 'designer'],
    colors: {
      light: 'bg-purple-50 text-purple-700 border border-purple-200',
      dark: 'bg-purple-500/20 text-purple-300 border border-purple-500/30',
    },
  },
  {
    keywords: ['backend', 'devops'],
    colors: {
      light: 'bg-sky-50 text-sky-700 border border-sky-200',
      dark: 'bg-sky-500/20 text-sky-300 border border-sky-500/30',
    },
  },
  {
    keywords: ['fullstack', 'software'],
    colors: {
      light: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
      dark: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30',
    },
  },
  {
    keywords: ['manager', 'owner', 'cto', 'scrum'],
    colors: {
      light: 'bg-amber-50 text-amber-700 border border-amber-200',
      dark: 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
    },
  },
  {
    keywords: ['qa', 'test'],
    colors: {
      light: 'bg-rose-50 text-rose-700 border border-rose-200',
      dark: 'bg-rose-500/20 text-rose-300 border border-rose-500/30',
    },
  },
  {
    keywords: ['data', 'analyst'],
    colors: {
      light: 'bg-teal-50 text-teal-700 border border-teal-200',
      dark: 'bg-teal-500/20 text-teal-300 border border-teal-500/30',
    },
  },
  {
    keywords: ['mobile'],
    colors: {
      light: 'bg-green-50 text-green-700 border border-green-200',
      dark: 'bg-green-500/20 text-green-300 border border-green-500/30',
    },
  },
];

const OTHER_ROLE_COLORS: PillColors = {
  light: 'bg-slate-100 text-slate-600 border border-slate-300',
  dark: 'bg-slate-600/40 text-slate-300 border border-slate-500/30',
};

export function rolePillClass(role: string, theme: 'light' | 'dark') {
  const normalizedRole = role.toLowerCase();
  const match = ROLE_PILL_COLORS.find(({ keywords }) => keywords.some(keyword => normalizedRole.includes(keyword)));
  return (match?.colors ?? OTHER_ROLE_COLORS)[theme];
}

export function formatDate(value?: string, locale = 'en') {
  if (!value) return '-';
  return formatDay(value, getDateLocale(locale), { year: 'numeric', month: 'short', day: '2-digit' });
}
