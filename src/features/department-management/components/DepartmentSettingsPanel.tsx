import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { formatDate, SectionIntro } from '@/features/product-management/components/ProductManagementUi';
import type { Department } from '../types';
import { departmentCategoryLabel } from '../utils/departmentCategory';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';
import { InfoTile } from './DepartmentManagementUi';

export function DepartmentSettingsPanel({
  department,
  canManage,
  copy,
  onEdit,
  onDelete,
}: {
  department: Department;
  canManage: boolean;
  copy: DepartmentManagementCopy;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const { currentProduct } = useProduct();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="space-y-5">
      <SectionIntro theme={theme} title={copy.settings} subtitle={copy.settingsSubtitle} />
      <div className="grid gap-4 md:grid-cols-2">
        <InfoTile theme={theme} label={copy.name} value={department.name} />
        <InfoTile
          theme={theme}
          label={t('enterpriseUi.category')}
          value={department.categoryName ? departmentCategoryLabel(department.categoryName, locale) : '-'}
        />
        <InfoTile theme={theme} label={copy.workspaceLabel} value={currentProduct || '-'} />
        <InfoTile theme={theme} label={copy.createdAt} value={formatDate(department.createdAt, locale)} />
        <InfoTile
          theme={theme}
          label={copy.updatedAt}
          value={formatDate(department.updatedAt || department.createdAt, locale)}
        />
      </div>
      {canManage ? (
        <>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onEdit}
              className={`rounded-md border px-3.5 py-2 text-sm font-semibold transition ${workspace.buttonSecondary}`}
            >
              {copy.editDepartment}
            </button>
          </div>
          <div
            className={`rounded-md border px-4 py-3 border-rose-200 bg-rose-50/40 dark:border-rose-500/20 dark:bg-rose-500/5`}
          >
            <div className={`text-sm font-semibold text-rose-700 dark:text-rose-200`}>{copy.dangerZone}</div>
            <p className={`mt-1 text-xs leading-5 ${workspace.textSecondary}`}>{copy.deleteWarning}</p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onDelete}
                className={`rounded-md border px-3.5 py-2 text-sm font-semibold transition border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-500/25 dark:text-rose-300 dark:hover:bg-rose-500/10`}
              >
                {copy.deleteDepartment}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
