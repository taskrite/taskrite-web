import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { PageTrail } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { scopeTrail } from '@/hooks/useScopeTrail';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';

export function DepartmentDirectoryHeader({
  loaded,
  empty,
  refreshing,
  canManage,
  copy,
  onRefresh,
  onExport,
  onCreate,
}: {
  loaded: boolean;
  /** Loaded without any department. */
  empty: boolean;
  refreshing: boolean;
  canManage: boolean;
  copy: DepartmentManagementCopy;
  onRefresh: () => void;
  onExport: () => void;
  onCreate: () => void;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const { currentAccountName, currentProduct } = useProduct();
  return (
    <header className="dm-page-heading">
      <div>
        <PageTrail
          theme={theme}
          items={[...scopeTrail(currentAccountName, currentProduct), locale === 'tr' ? 'Departmanlar' : 'Departments']}
        />
        <h1>{locale === 'tr' ? 'Departmanlar' : 'Departments'}</h1>
        <p>
          {locale === 'tr'
            ? 'Çalışma alanınızdaki departmanları ve ekip üyelerini yönetin.'
            : 'Manage the departments and team members in your workspace.'}
        </p>
      </div>
      <div className="dm-heading-actions">
        <details className="dm-directory-actions">
          <summary
            aria-label={locale === 'tr' ? 'Diğer departman işlemleri' : 'More department actions'}
            title={locale === 'tr' ? 'Yenile, dışa aktar' : 'Refresh, export'}
          >
            <span aria-hidden="true">···</span> {locale === 'tr' ? 'Diğer' : 'More'}
          </summary>
          <div>
            <button type="button" disabled={refreshing} onClick={onRefresh}>
              {copy.refresh}
            </button>
            <button type="button" disabled={!loaded} onClick={onExport}>
              {copy.export}
            </button>
          </div>
        </details>
        {/* With no departments the empty state carries the one create button. */}
        {canManage && !empty && (
          <EnterpriseButton theme={theme} variant="primary" onClick={onCreate}>
            + {locale === 'tr' ? 'Yeni departman' : 'New department'}
          </EnterpriseButton>
        )}
      </div>
    </header>
  );
}
