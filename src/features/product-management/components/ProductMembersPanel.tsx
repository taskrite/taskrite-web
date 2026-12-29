import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { EnterpriseMetaPill } from '@/components/layout/EnterpriseShell';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { MemberActionMenu } from '../hooks/useMemberActionMenu';
import type { MemberFilters } from '../hooks/useMemberFilters';
import type { RequestFailure, TeamMember } from '../types';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { productRoleLabel } from '../utils/productRoleLabel';
import { ProductIcon } from './ProductIcon';
import { EmptyStateCard, formatDate, rolePillClass, SectionIntro } from './ProductManagementUi';

type MemberActionHandlers = {
  onChangeRole: (member: TeamMember) => void;
  onEditPermissions: (member: TeamMember) => void;
  onRemove: (member: TeamMember) => void;
};

function MemberActions({
  member,
  menu,
  copy,
  onChangeRole,
  onEditPermissions,
  onRemove,
}: MemberActionHandlers & {
  member: TeamMember;
  menu: MemberActionMenu;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const open = menu.openMemberId === member.id;
  return (
    <div
      className="relative"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          menu.close();
          event.currentTarget.querySelector('button')?.focus();
        }
      }}
    >
      <button
        type="button"
        onClick={event => {
          menu.toggle(member.id, event.currentTarget);
        }}
        className={`flex h-10 w-10 items-center justify-center rounded-md border text-sm font-semibold transition ${workspace.buttonSecondary}`}
        aria-label={`${copy.memberActionsAria}: ${member.name}`}
        aria-expanded={open}
        aria-controls={open ? `member-actions-${member.id}` : undefined}
      >
        {'\u22ef'}
      </button>
      {open ? (
        <div
          id={`member-actions-${member.id}`}
          role="group"
          aria-label={copy.memberActionsAria}
          className={`absolute right-0 z-[140] w-44 rounded-md border p-1 shadow-2xl ${menu.opensUpward ? 'bottom-11' : 'top-11'} border-tr-border bg-tr-surface`}
        >
          <button
            type="button"
            onClick={() => {
              onChangeRole(member);
            }}
            className={`w-full rounded-md px-2.5 py-2 text-left text-xs font-semibold transition ${workspace.buttonGhost}`}
          >
            {copy.changeRole}
          </button>
          <button
            type="button"
            onClick={() => {
              onEditPermissions(member);
            }}
            className={`w-full rounded-md px-2.5 py-2 text-left text-xs font-semibold transition ${workspace.buttonGhost}`}
          >
            {copy.viewPermissions}
          </button>
          <button
            type="button"
            onClick={() => {
              menu.close();
              onRemove(member);
            }}
            className={`w-full rounded-md px-2.5 py-2 text-left text-xs font-semibold transition text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10`}
          >
            {copy.remove}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MemberRow({
  member,
  menu,
  copy,
  canEditMember,
  actions,
}: {
  member: TeamMember;
  menu: MemberActionMenu;
  copy: ProductManagementCopy;
  canEditMember: (member: TeamMember) => boolean;
  actions: MemberActionHandlers;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div
      className={`pm-member-row relative flex flex-col gap-3 px-3 py-2.5 sm:flex-row sm:items-center ${menu.openMemberId === member.id ? 'z-[120]' : 'z-0'}`}
    >
      <UserAvatar
        displayName={member.name}
        username={member.email}
        profileImageUrl={member.avatarUrl ?? member.profileImageUrl ?? null}
        size="md"
        roundedClassName="rounded-md"
        isDark={theme === 'dark'}
      />
      <div className="min-w-0 flex-1">
        <div className={`pm-member-name text-sm font-semibold ${workspace.textPrimary}`}>{member.name}</div>
        <div className={`pm-member-email mt-1 text-xs ${workspace.textSecondary}`}>{member.email || '-'}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${rolePillClass(member.role, theme)}`}>
          {productRoleLabel(member.role, locale)}
        </span>
        {member.joinDate && (
          <EnterpriseMetaPill
            theme={theme}
          >{`${copy.joinedDate}: ${formatDate(member.joinDate, locale)}`}</EnterpriseMetaPill>
        )}
        {canEditMember(member) ? <MemberActions member={member} menu={menu} copy={copy} {...actions} /> : null}
      </div>
    </div>
  );
}

/** Team tab: search, role filter and the member list with its row actions. */
export function ProductMembersPanel({
  members,
  filters,
  loading,
  failure,
  onRetry,
  menu,
  copy,
  canManage,
  canEditMember,
  onInvite,
  onChangeRole,
  onEditPermissions,
  onRemove,
}: MemberActionHandlers & {
  members: TeamMember[];
  filters: MemberFilters;
  loading: boolean;
  failure: RequestFailure | null;
  onRetry: () => void;
  menu: MemberActionMenu;
  copy: ProductManagementCopy;
  canManage: boolean;
  canEditMember: (member: TeamMember) => boolean;
  onInvite: () => void;
}) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="space-y-4">
      <SectionIntro title={copy.members} subtitle={copy.membersSubtitle} theme={theme} />
      <div className="pm-subsection-heading">
        <p className="pm-member-meta">
          {translate(locale, members.length === 1 ? 'ui.productCard.memberCountOne' : 'ui.productCard.memberCount', {
            count: members.length,
          })}
        </p>
        {canManage && (
          <button type="button" onClick={onInvite} className="pm-button pm-button-primary">
            <ProductIcon name="plus" />
            {copy.addMember}
          </button>
        )}
      </div>

      <div className="pm-member-filters">
        <input
          type="search"
          aria-label={t('adminWave.memberSearch')}
          placeholder={t('adminWave.memberSearch')}
          value={filters.search}
          onChange={event => {
            filters.changeSearch(event.target.value);
            menu.close();
          }}
          className={`min-w-0 rounded-md border px-3 py-2 text-sm ${workspace.inputSoft}`}
        />
        <select
          aria-label={t('adminWave.memberRole')}
          value={filters.role}
          onChange={event => {
            filters.changeRole(event.target.value);
            menu.close();
          }}
          className={`min-w-0 rounded-md border px-3 py-2 text-sm ${workspace.inputSoft}`}
        >
          <option value="">{t('adminWave.allRoles')}</option>
          {filters.roles.map(role => (
            <option key={role} value={role}>
              {productRoleLabel(role, locale)}
            </option>
          ))}
        </select>
      </div>
      <div
        className={`rounded-md border ${menu.openMemberId ? 'overflow-visible' : 'overflow-hidden'} ${workspace.surface}`}
      >
        {loading ? (
          <div className="space-y-3 p-4" role="status" aria-label={copy.loading}>
            {[0, 1, 2].map(index => (
              <div key={index} className={`h-16 animate-pulse rounded-md border ${workspace.surfaceSoft}`} />
            ))}
          </div>
        ) : failure ? (
          <RequestErrorNotice source="product" status={failure.status} onRetry={onRetry} />
        ) : members.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard theme={theme} title={copy.membersEmpty} description={copy.roleChangeNote} />
          </div>
        ) : filters.filtered.length === 0 ? (
          <p role="status" className={`p-4 text-sm ${workspace.textSecondary}`}>
            {t('adminWave.noMatchingMembers')}
          </p>
        ) : (
          <div className="divide-y dark:divide-slate-800">
            {filters.visible.map(member => (
              <MemberRow
                key={member.id}
                member={member}
                menu={menu}
                copy={copy}
                canEditMember={canEditMember}
                actions={{ onChangeRole, onEditPermissions, onRemove }}
              />
            ))}
          </div>
        )}
      </div>
      {filters.filtered.length > filters.visible.length && (
        <div className="pm-member-filters">
          <p role="status" className="pm-member-meta">
            {t('adminWave.shownMembers', {
              shown: filters.visible.length,
              total: filters.filtered.length,
            })}
          </p>
          <button type="button" className="pm-button" onClick={filters.showMore}>
            {t('adminWave.showMoreMembers')}
          </button>
        </div>
      )}
    </div>
  );
}
