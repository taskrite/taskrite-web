import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import type { Department, RequestFailure } from '../types';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';
import { EmptyStateCard } from './DepartmentManagementUi';
import { DepartmentCard } from './DepartmentWorkspace';

const SKELETON_CARDS = 6;

/** Department grid with its loading, error and empty states. */
export function DepartmentDirectoryList({
  departments,
  loading,
  failure,
  canManage,
  copy,
  detailHref,
  onOpen,
  onRetry,
  onCreate,
}: {
  departments: Department[];
  loading: boolean;
  failure: RequestFailure | null;
  canManage: boolean;
  copy: DepartmentManagementCopy;
  detailHref: (department: Department) => string;
  onOpen: () => void;
  onRetry: () => void;
  onCreate: () => void;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  if (loading) {
    return (
      <div
        className="dm-grid"
        role="status"
        aria-label={locale === 'tr' ? 'Departmanlar yükleniyor' : 'Loading departments'}
      >
        {Array.from({ length: SKELETON_CARDS }, (_, i) => (
          <div key={i} className="dm-skeleton animate-pulse" />
        ))}
      </div>
    );
  }
  if (failure) return <RequestErrorNotice source="departments" status={failure.status} onRetry={onRetry} />;
  if (departments.length === 0) {
    return (
      <EmptyStateCard
        theme={theme}
        title={copy.noDepartments}
        description={canManage ? copy.emptyManagerHint : copy.emptyViewerHint}
        actionLabel={canManage ? copy.createDepartment : undefined}
        onAction={canManage ? onCreate : undefined}
      />
    );
  }
  return (
    <div className="dm-grid">
      {departments.map(department => (
        <DepartmentCard
          key={department.id}
          department={department}
          href={detailHref(department)}
          onOpen={onOpen}
          isDark={theme === 'dark'}
          tr={locale === 'tr'}
        />
      ))}
    </div>
  );
}
