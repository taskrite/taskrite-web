import type { useAppDialog } from '@/context/AppDialogContext';
import { useNotification } from '@/context/NotificationContext';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { removeDepartmentMemberResponse, updateDepartmentMemberRoleResponse } from '../api/departmentApi';
import type { Department, DepartmentMemberRole } from '../types';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';

/** Removing a member and changing the department role, from the member list's row menu. */
export function useDepartmentMemberActions({
  productId,
  department,
  canManage,
  scope,
  appDialog,
  copy,
  fetchMembers,
  fetchDepartments,
}: {
  productId: number | null;
  department: Department | null;
  canManage: boolean;
  scope: ReturnType<typeof useAsyncScope>;
  appDialog: ReturnType<typeof useAppDialog>;
  copy: DepartmentManagementCopy;
  fetchMembers: (departmentId: number) => Promise<void>;
  fetchDepartments: () => Promise<void>;
}) {
  const { addNotification } = useNotification();

  const removeMember = (userId: number) =>
    appDialog.guard(async () => {
      if (
        !canManage ||
        !productId ||
        !department ||
        !(await appDialog.confirm({ description: copy.confirmRemoveUser, variant: 'danger' }))
      )
        return;
      const isCurrent = scope.capture();
      try {
        const response = await removeDepartmentMemberResponse(productId, department.id, userId);
        if (!response.ok) throw new Error('Failed to remove user');
        if (!isCurrent()) return;
        addNotification(copy.userRemoved, 'success');
        await fetchMembers(department.id);
        await fetchDepartments();
      } catch {
        if (isCurrent()) addNotification(copy.removeUserError, 'error');
      }
    }, undefined);

  const changeRole = (userId: number, role: DepartmentMemberRole) =>
    appDialog.guard(async () => {
      if (!canManage || !productId || !department) return;
      const isCurrent = scope.capture();
      try {
        const response = await updateDepartmentMemberRoleResponse(productId, department.id, userId, role);
        if (!response.ok) throw new Error('Failed to change department role');
        if (!isCurrent()) return;
        addNotification(role === 'manager' ? copy.managerAssigned : copy.managerRevoked, 'success');
        await fetchMembers(department.id);
      } catch {
        if (isCurrent()) addNotification(copy.roleChangeError, 'error');
      }
    }, undefined);

  return { removeMember, changeRole };
}
