import React from 'react';
import { fetchProductDepartments } from '../api/supportTicketApi';

/** Accepts a positive number or a string of digits; department names are not ids. */
function departmentIdFrom(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  const digits = value?.trim() ?? '';
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/**
 * Resolves the department of a ticket to its current name. Department names are a nicety: when they cannot be
 * loaded, the text stored on the ticket is shown.
 */
export function useDepartmentNameResolver(productId: number | null, enabled: boolean, scopeKey: string) {
  const [nameById, setNameById] = React.useState<Record<number, string>>({});

  React.useEffect(() => {
    setNameById({});
    if (!productId || !enabled) return;
    let cancelled = false;
    fetchProductDepartments(productId)
      .then(departments => {
        const named = departments.map(({ id, name }) => ({ id, name: name.trim() }));
        if (!cancelled)
          setNameById(Object.fromEntries(named.filter(({ id, name }) => id > 0 && name).map(d => [d.id, d.name])));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [productId, enabled, scopeKey]);

  return (storedNameOrId?: string | null, id?: number | null) => {
    const departmentId = departmentIdFrom(id) ?? departmentIdFrom(storedNameOrId);
    return (departmentId && nameById[departmentId]) || String(storedNameOrId || '').trim() || '-';
  };
}
