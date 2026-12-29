import type { Department } from '../types';

const sameName = (left: string, right: string) => left.trim().toLowerCase() === right.trim().toLowerCase();

export function departmentNameById(departments: Department[], id?: number | null, fallback = ''): string {
  if (!id) return fallback;
  return departments.find(department => department.id === id)?.name || fallback;
}

/** Name to show for a department that arrives as an id or as a name; empty while the name of an id is unknown. */
export function departmentLabel(departments: Department[], value: unknown): string {
  const isName = typeof value === 'string' && Number.isNaN(Number(value));
  return isName ? value.trim() : departmentNameById(departments, Number(value));
}

/** Tickets carry their department as an id, a numeric string or a name; resolves any of them to the id. */
export function departmentIdFromValue(departments: Department[], value: unknown, fallbackName = ''): number | null {
  const idByName = (name: string) => departments.find(department => sameName(department.name, name))?.id;

  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const numericValue = Number(value);
    if (Number.isFinite(numericValue)) return numericValue;
    const id = idByName(value);
    if (id !== undefined) return id;
  }
  if (fallbackName.trim()) return idByName(fallbackName) ?? null;
  return null;
}
