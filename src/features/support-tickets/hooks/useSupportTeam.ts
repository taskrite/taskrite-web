import React from 'react';
import { fetchProductTeamMemberPermissionsResponse, fetchProductTeamResponse } from '@/features/product-management';
import {
  fetchCurrentUserDepartment,
  fetchProductDepartments,
  type UserDepartmentResult,
} from '../api/supportTicketApi';
import type { Department } from '../types';
import { canAssignTickets } from '../utils/assignPermission';
import { departmentIdFromValue, departmentNameById } from '../utils/departments';

const NO_DEPARTMENT: UserDepartmentResult = { departmentId: null, departmentName: '' };

const jsonOrNull = (request: Promise<Response>): Promise<unknown> =>
  request.then(response => (response.ok ? response.json().catch(() => null) : null)).catch(() => null);

function useAssignPermission(productId: number | null, userId: number | undefined) {
  const [allowed, setAllowed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    setAllowed(false);
    if (!productId || !userId) return;

    Promise.all([
      jsonOrNull(fetchProductTeamMemberPermissionsResponse(productId, userId)),
      jsonOrNull(fetchProductTeamResponse(productId)),
    ])
      .then(([permissions, team]) => {
        if (!cancelled) setAllowed(canAssignTickets(permissions, team, Number(userId)));
      })
      .catch(() => {
        if (!cancelled) setAllowed(false);
      });

    return () => {
      cancelled = true;
    };
  }, [productId, userId]);

  return allowed;
}

/** The workspace's departments, and the current user's place in them. */
export function useSupportTeam(productId: number | null, userId: number | undefined) {
  const canAssign = useAssignPermission(productId, userId);
  const [departments, setDepartments] = React.useState<Department[]>([]);
  const [userDepartment, setUserDepartment] = React.useState<UserDepartmentResult>(NO_DEPARTMENT);

  const loadDepartments = React.useCallback(async () => {
    if (!productId) return;
    try {
      setDepartments(await fetchProductDepartments(productId));
    } catch (error) {
      console.error('Error fetching departments:', error);
      return;
    }
    try {
      setUserDepartment(await fetchCurrentUserDepartment(productId));
    } catch (error) {
      console.error('Error fetching user department:', error);
      setUserDepartment(NO_DEPARTMENT);
    }
  }, [productId]);

  React.useEffect(() => {
    void loadDepartments();
  }, [loadDepartments, userId]);

  const getDepartmentNameById = React.useCallback(
    (departmentId?: number | null, fallback = '') => departmentNameById(departments, departmentId, fallback),
    [departments],
  );
  const getDepartmentIdFromValue = React.useCallback(
    (value: unknown, fallbackName = '') => departmentIdFromValue(departments, value, fallbackName),
    [departments],
  );

  return { departments, userDepartment, canAssign, getDepartmentNameById, getDepartmentIdFromValue };
}
