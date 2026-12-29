import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { formatDate } from '@/features/product-management/components/ProductManagementUi';
import type { Department, DepartmentSection } from '../types';
import { departmentCategoryLabel } from '../utils/departmentCategory';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';
import { InfoTile } from './DepartmentManagementUi';

export function DepartmentOverviewPanel({
  department,
  canManage,
  copy,
  onSelectSection,
}: {
  department: Department;
  canManage: boolean;
  copy: DepartmentManagementCopy;
  onSelectSection: (section: DepartmentSection) => void;
}) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const { currentProduct } = useProduct();
  return (
    <div className="dm-overview">
      <section className="dm-panel">
        <h2>{copy.description}</h2>
        <p>{department.description || copy.noDescriptionFallback}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <InfoTile theme={theme} label={copy.workspaceLabel} value={currentProduct || '—'} />
          <InfoTile
            theme={theme}
            label={t('enterpriseUi.category')}
            value={department.categoryName ? departmentCategoryLabel(department.categoryName, locale) : '—'}
          />
          <InfoTile theme={theme} label={copy.createdAt} value={formatDate(department.createdAt, locale)} />
        </div>
      </section>
      <aside className="dm-panel">
        <h2>{copy.quickActions}</h2>
        <button type="button" className="dm-button" onClick={() => onSelectSection('members')}>
          {copy.members}
        </button>
        {canManage && (
          <button type="button" className="dm-button mt-3" onClick={() => onSelectSection('settings')}>
            {copy.settings}
          </button>
        )}
        <p className="dm-muted mt-4">
          {locale === 'tr'
            ? 'Departman üyeleri ve kategori ayarları mevcut destek talebi akışlarında kullanılır.'
            : 'Department membership and category settings are used by the existing support ticket workflows.'}
        </p>
      </aside>
    </div>
  );
}
