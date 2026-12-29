import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { EnterpriseMetaPill } from '@/components/layout/EnterpriseShell';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { formatDate, rolePillClass, SectionIntro } from '@/features/product-management/components/ProductManagementUi';
import type { DepartmentMemberFilters } from '../hooks/useDepartmentMemberFilters';
import type { DepartmentMember, DepartmentMemberRole, RequestFailure } from '../types';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';
import { departmentMemberRole, departmentRoleLabel, isDepartmentManager } from '../utils/departmentMembers';
import { EmptyStateCard } from './DepartmentManagementUi';

type MemberActionHandlers = {
  onChangeRole: (member: DepartmentMember, role: DepartmentMemberRole) => void;
  onRemove: (member: DepartmentMember) => void;
};

type MemberMenu = MemberActionHandlers & { opensUpward: boolean; onOpenChange: (open: boolean) => void };

/** The detail card clips overflow, so menus near the bottom of the list open upward. */
const menuOpensUpward = (index: number, count: number) => index === count - 1 || (count > 2 && index >= count - 2);

function MemberActions({
  member,
  copy,
  open,
  opensUpward,
  onOpenChange,
  onChangeRole,
  onRemove,
}: MemberMenu & {
  member: DepartmentMember;
  copy: DepartmentManagementCopy;
  open: boolean;
}) {
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const manager = isDepartmentManager(member);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className={`flex h-8 w-8 items-center justify-center rounded-md border text-sm font-semibold transition ${workspace.buttonSecondary}`}
        aria-label={copy.memberActionsAria}
      >
        {'\u22ef'}
      </button>
      {open ? (
        <div
          className={`absolute right-0 z-[140] w-56 rounded-md border p-1 shadow-2xl ${opensUpward ? 'bottom-9' : 'top-9'} border-tr-border bg-tr-surface`}
        >
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onChangeRole(member, manager ? 'member' : 'manager');
            }}
            className="w-full rounded-md px-2.5 py-2 text-left text-xs font-semibold text-tr-text-primary transition hover:bg-tr-surface-hover"
          >
            {manager ? copy.revokeManager : copy.makeManager}
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onRemove(member);
            }}
            className={`w-full rounded-md px-2.5 py-2 text-left text-xs font-semibold transition text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10`}
          >
            {copy.removeMember}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MemberRow({
  member,
  menuOpen,
  actions,
  copy,
}: {
  member: DepartmentMember;
  menuOpen: boolean;
  /** Null when the user may not manage the department. */
  actions: MemberMenu | null;
  copy: DepartmentManagementCopy;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`dm-member-row relative ${menuOpen ? 'z-[120]' : 'z-0'}`}>
      <UserAvatar
        displayName={member.userName}
        username={member.email}
        profileImageUrl={member.avatarUrl ?? member.profileImageUrl ?? null}
        size="md"
        roundedClassName="rounded-md"
        isDark={theme === 'dark'}
      />
      <div className="min-w-0 flex-1">
        <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{member.userName}</div>
        <div className={`mt-1 text-xs ${workspace.textSecondary}`}>{member.email}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${rolePillClass(departmentMemberRole(member.role), theme)}`}
          title={isDepartmentManager(member) ? copy.managerHint : undefined}
        >
          {departmentRoleLabel(member.role, copy)}
        </span>
        <EnterpriseMetaPill
          theme={theme}
        >{`${copy.assigned}: ${formatDate(member.joinDate, locale)}`}</EnterpriseMetaPill>
        {actions && <MemberActions member={member} copy={copy} open={menuOpen} {...actions} />}
      </div>
    </div>
  );
}

/** Members tab: search, role filter and the member list with its row actions. */
export function DepartmentMembersPanel({
  filters,
  loading,
  failure,
  canManage,
  canAddMembers,
  openMenuUserId,
  copy,
  onOpenMenuChange,
  onRetry,
  onAddMembers,
  onChangeRole,
  onRemove,
}: MemberActionHandlers & {
  filters: DepartmentMemberFilters;
  loading: boolean;
  failure: RequestFailure | null;
  canManage: boolean;
  /** Someone in the product is not in the department yet. */
  canAddMembers: boolean;
  /** Member whose row menu is open. */
  openMenuUserId: number | null;
  onOpenMenuChange: (userId: number | null) => void;
  copy: DepartmentManagementCopy;
  onRetry: () => void;
  onAddMembers: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="space-y-5">
      <SectionIntro theme={theme} title={copy.members} subtitle={copy.membersSubtitle} />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <input
            value={filters.search}
            onChange={event => filters.setSearch(event.target.value)}
            placeholder={copy.searchMembers}
            className={`min-w-0 flex-1 rounded-md border px-3.5 py-2.5 text-sm outline-none transition ${workspace.input}`}
          />
          <select
            value={filters.role}
            onChange={event => filters.setRole(event.target.value)}
            className={`rounded-md border px-3.5 py-2.5 text-sm outline-none transition ${workspace.input}`}
          >
            <option value="all">{copy.allRoles}</option>
            {filters.roles.map(role => (
              <option key={role} value={role}>
                {departmentRoleLabel(role, copy)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage ? (
            <button
              type="button"
              onClick={onAddMembers}
              disabled={!canAddMembers}
              className="tr-button-primary rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {copy.addMembers}
            </button>
          ) : null}
        </div>
      </div>

      {failure ? (
        <RequestErrorNotice source="departments" status={failure.status} onRetry={onRetry} />
      ) : loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map(index => (
            <div key={index} className={`h-16 animate-pulse rounded-md border ${workspace.surfaceSoft}`} />
          ))}
        </div>
      ) : filters.filtered.length === 0 ? (
        <EmptyStateCard
          theme={theme}
          title={copy.noMembers}
          description={canAddMembers ? copy.addMembersHint : copy.allAssignedHint}
        />
      ) : (
        <div className={`rounded-md border overflow-visible ${workspace.surface}`}>
          <div className="divide-y dark:divide-slate-800">
            {filters.visible.map((member, index) => (
              <MemberRow
                key={member.id}
                member={member}
                menuOpen={openMenuUserId === member.userId}
                copy={copy}
                actions={
                  canManage
                    ? {
                        onOpenChange: open => onOpenMenuChange(open ? member.userId : null),
                        opensUpward: menuOpensUpward(index, filters.filtered.length),
                        onChangeRole,
                        onRemove,
                      }
                    : null
                }
              />
            ))}
            {filters.filtered.length > filters.visible.length && (
              <button type="button" className="dm-button" onClick={filters.showMore}>
                {t('adminWave.showMoreMembers')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
