import type { DashboardDepartment } from '../types';

const TEXT = {
  tr: { label: 'Departman', selectLabel: 'Dashboard departmanı', all: 'Yetkili departmanlarım' },
  en: { label: 'Department', selectLabel: 'Dashboard department', all: 'My authorized departments' },
};

type DepartmentSelectorProps = {
  locale: 'tr' | 'en';
  departments: DashboardDepartment[];
  /** Null stands for all departments of the user. */
  value: number | null;
  disabled: boolean;
  onChange: (departmentId: number | null) => void;
};

export function DepartmentSelector({ locale, departments, value, disabled, onChange }: DepartmentSelectorProps) {
  const text = TEXT[locale];
  return (
    <label className="dashboard-department-field flex items-center gap-2 text-xs">
      <span>{text.label}</span>
      <select
        aria-label={text.selectLabel}
        disabled={disabled}
        value={value ?? ''}
        onChange={event => onChange(event.target.value ? Number(event.target.value) : null)}
        className="h-9 min-w-0 max-w-[200px] rounded-lg border border-slate-300 bg-transparent px-2 dark:border-slate-700"
      >
        <option value="">{text.all}</option>
        {departments
          .filter(department => department.id)
          .map(department => (
            <option key={department.id} value={department.id!}>
              {department.name}
            </option>
          ))}
      </select>
    </label>
  );
}
