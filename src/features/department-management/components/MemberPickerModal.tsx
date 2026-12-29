import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { rolePillClass } from '@/features/product-management/components/ProductManagementUi';
import type { MemberPicker } from '../hooks/useMemberPicker';
import type { ProductPeople } from '../hooks/useProductPeople';
import type { ProductUser } from '../types';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';
import { EmptyStateCard } from './DepartmentManagementUi';

function CandidateRow({
  user,
  selected,
  disabled,
  onToggle,
}: {
  user: ProductUser;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  return (
    <label
      className={`block w-full cursor-pointer rounded-md border p-2 text-left transition ${
        selected
          ? 'border-blue-200 bg-blue-50 dark:border-blue-500/40 dark:bg-blue-500/12'
          : `${workspace.surfaceSoft} ${workspace.hover}`
      }`}
    >
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          disabled={disabled}
          aria-label={user.name}
          className="h-5 w-5 shrink-0 rounded border-slate-300"
        />
        <UserAvatar
          displayName={user.name}
          username={user.email}
          profileImageUrl={user.avatarUrl ?? user.profileImageUrl ?? null}
          size="md"
          isDark={theme === 'dark'}
        />
        <div className="min-w-0 flex-1">
          <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{user.name}</div>
          <div className={`mt-1 text-xs ${workspace.textSecondary}`}>{user.email}</div>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${rolePillClass(user.role, theme)}`}
        >
          {user.role}
        </span>
      </div>
    </label>
  );
}

/** Dialog that adds people of the product to a department. */
export function MemberPickerModal({
  open,
  picker,
  people,
  departmentName,
  memberCount,
  loadingMembers,
  copy,
}: {
  open: boolean;
  picker: MemberPicker;
  people: ProductPeople;
  departmentName: string | undefined;
  memberCount: number;
  loadingMembers: boolean;
  copy: DepartmentManagementCopy;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const { selectedUserIds, adding } = picker;
  return (
    <EnterpriseModal
      ariaLabel={copy.addTeamMembers}
      theme={theme}
      open={open}
      busy={adding}
      onClose={picker.close}
      className="dm-member-picker max-w-2xl"
    >
      <div className="flex min-w-0 flex-col">
        <div
          className={`sticky top-0 z-10 flex items-center justify-between border-b px-3 py-3 sm:px-6 ${workspace.modal} ${workspace.border}`}
        >
          <div className="min-w-0 break-words">
            <h2 className={`text-lg font-semibold ${workspace.textPrimary}`}>{copy.addTeamMembers}</h2>
            <p className={`mt-1 text-sm ${workspace.textSecondary}`}>
              {copy.targetDepartment}: <span className={workspace.textPrimary}>{departmentName || '-'}</span> {'\u00b7'}{' '}
              {copy.currentMemberCount}: {memberCount}
            </p>
          </div>
          <button
            type="button"
            disabled={adding}
            aria-label={t('common.close')}
            onClick={picker.close}
            className={`rounded-md p-2 ${workspace.buttonGhost}`}
          >
            {'\u00d7'}
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-3 py-4 sm:px-6">
          <div className="space-y-3">
            {selectedUserIds.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {selectedUserIds.map(userId => {
                  const selectedUser = picker.candidates.find(item => item.userId === userId);
                  if (!selectedUser) return null;
                  return (
                    <span
                      key={userId}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${workspace.badgeAccent}`}
                    >
                      <UserAvatar
                        displayName={selectedUser.name}
                        username={selectedUser.email}
                        profileImageUrl={selectedUser.avatarUrl ?? selectedUser.profileImageUrl ?? null}
                        size="xs"
                        isDark={theme === 'dark'}
                      />
                      {selectedUser.name}
                    </span>
                  );
                })}
              </div>
            ) : null}

            <input
              type="text"
              value={picker.search}
              aria-label={copy.searchMembers}
              disabled={adding}
              onChange={event => picker.changeSearch(event.target.value)}
              placeholder={copy.searchMembers}
              className={`w-full rounded-md border px-3.5 py-2.5 text-sm outline-none transition ${workspace.input}`}
            />
          </div>

          {people.loading ? (
            <p role="status">{t('common.loading')}</p>
          ) : people.failure ? (
            <RequestErrorNotice
              source="departments"
              status={people.failure.status}
              onRetry={() => void people.fetchPeople()}
            />
          ) : picker.candidates.length === 0 ? (
            <EmptyStateCard theme={theme} title={copy.noAvailableUsers} description={copy.allAssignedHint} />
          ) : picker.matches.length === 0 ? (
            <EmptyStateCard theme={theme} title={copy.noParticipantsFound} description={copy.searchMembers} />
          ) : (
            <div className={`rounded-md border ${workspace.surface}`}>
              <div className="max-h-[26rem] overflow-y-auto p-3">
                <div className="space-y-2">
                  {picker.visible.map(user => (
                    <CandidateRow
                      key={user.userId}
                      user={user}
                      selected={selectedUserIds.includes(user.userId)}
                      disabled={adding}
                      onToggle={() => picker.toggle(user.userId)}
                    />
                  ))}
                  {picker.matches.length > picker.visible.length && (
                    <button type="button" className="dm-button" onClick={picker.showMore}>
                      {t('adminWave.showMoreMembers')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {picker.error && (
          <p role="alert" className="px-3 text-sm text-red-700 dark:text-red-300">
            {picker.error}
          </p>
        )}
        <div
          className={`sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t px-3 py-3 sm:px-6 ${workspace.modal} ${workspace.border}`}
        >
          <div role="status" className={`text-sm ${workspace.textSecondary}`}>
            {selectedUserIds.length > 0 ? `${selectedUserIds.length} ${copy.usersSelected}` : copy.selectUser}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={adding}
              onClick={picker.clearSelection}
              className={`rounded-md px-4 py-2 text-sm font-semibold ${workspace.buttonGhost}`}
            >
              {copy.clearSelection}
            </button>
            <button
              type="button"
              disabled={adding}
              onClick={picker.close}
              className={`rounded-md px-4 py-2 text-sm font-semibold ${workspace.buttonGhost}`}
            >
              {copy.cancel}
            </button>
            <button
              type="button"
              onClick={() => void picker.addSelected()}
              disabled={adding || loadingMembers || people.loading || !!people.failure || selectedUserIds.length === 0}
              className="tr-button-primary rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {copy.addMembers}
            </button>
          </div>
        </div>
      </div>
    </EnterpriseModal>
  );
}
