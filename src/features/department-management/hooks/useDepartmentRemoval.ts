import React from 'react';
import { useNotification } from '@/context/NotificationContext';
import { deleteDepartmentResponse } from '../api/departmentApi';
import type { Department } from '../types';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';

/** Deleting the opened department: `request` asks, `confirm` sends the request. */
export function useDepartmentRemoval({
  productId,
  departments,
  department,
  canManage,
  copy,
  onRemoved,
}: {
  productId: number | null;
  departments: Department[];
  department: Department | null;
  canManage: boolean;
  copy: DepartmentManagementCopy;
  onRemoved: () => void;
}) {
  const { addNotification } = useNotification();
  // Only valid for the product it was opened on.
  const [target, setTarget] = React.useState<{ id: number; name: string; productId: number } | null>(null);

  React.useEffect(() => {
    setTarget(null);
  }, [productId, canManage]);

  const findDepartment = (id: number) =>
    departments.find(item => item.id === id) || (department?.id === id ? department : null);

  return {
    open: !!target && target.productId === productId && canManage,
    objectName: target?.name,
    request: () => {
      if (!productId || !canManage || !department) return;
      const name = (findDepartment(department.id) ?? department).name;
      setTarget({ id: department.id, name, productId });
    },
    cancel: () => setTarget(null),
    confirm: async () => {
      if (!target || target.productId !== productId || !canManage) throw new Error('Scope changed');
      if (!productId || !findDepartment(target.id)) return;
      try {
        const response = await deleteDepartmentResponse(productId, target.id);
        if (!response.ok) throw new Error('Failed to delete department');
        addNotification(copy.departmentDeleted, 'success');
        onRemoved();
      } catch {
        addNotification(copy.deleteError, 'error');
        throw new Error('Department removal failed');
      }
    },
  };
}
