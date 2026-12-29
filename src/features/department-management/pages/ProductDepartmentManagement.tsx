import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EnterpriseCard, EnterprisePage } from '@/components/layout/EnterpriseShell';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { useAppDialog } from '@/context/AppDialogContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import DirectoryDetailState from '@/features/product-management/components/DirectoryDetailState';
import ProductAuditLogTab from '@/features/product-management/components/ProductAuditLogTab';
import { SectionIntro } from '@/features/product-management/components/ProductManagementUi';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { parseEntityId, useDirectoryNavigation } from '@/hooks/useDirectoryNavigation';
import { scopeTrail } from '@/hooks/useScopeTrail';
import { saveBlob } from '@/lib/files/saveBlob';
import { DepartmentDirectoryHeader } from '../components/DepartmentDirectoryHeader';
import { DepartmentDirectoryList } from '../components/DepartmentDirectoryList';
import { DepartmentEditorModal } from '../components/DepartmentEditorModal';
import { OperationalNote } from '../components/DepartmentManagementUi';
import { DepartmentMembersPanel } from '../components/DepartmentMembersPanel';
import { DepartmentOverviewPanel } from '../components/DepartmentOverviewPanel';
import { DepartmentSettingsPanel } from '../components/DepartmentSettingsPanel';
import { DepartmentDetailHeader } from '../components/DepartmentWorkspace';
import { MemberPickerModal } from '../components/MemberPickerModal';
import { useDepartmentCategories } from '../hooks/useDepartmentCategories';
import { useDepartmentDirectory } from '../hooks/useDepartmentDirectory';
import { useDepartmentEditor } from '../hooks/useDepartmentEditor';
import { useDepartmentMemberActions } from '../hooks/useDepartmentMemberActions';
import { useDepartmentMemberFilters } from '../hooks/useDepartmentMemberFilters';
import { useDepartmentMembers } from '../hooks/useDepartmentMembers';
import { useDepartmentRemoval } from '../hooks/useDepartmentRemoval';
import { useMemberPicker } from '../hooks/useMemberPicker';
import { useProductPeople } from '../hooks/useProductPeople';
import type { Department, DepartmentSection } from '../types';
import { buildDepartmentManagementCopy } from '../utils/departmentManagementCopy';
import '@/styles/enterpriseAdmin.css';

const SECTIONS: readonly DepartmentSection[] = ['overview', 'members', 'settings', 'audit'];

function downloadDepartments(departments: Department[]) {
  const json = JSON.stringify(departments, null, 2);
  saveBlob(new Blob([json], { type: 'application/json' }), 'taskrite-departments.json');
}

/** Departments of the current product (/crm/departments) and the detail page of one department. */
const ProductDepartmentManagement: React.FC = () => {
  // An open confirmation is dropped when the product or department it is about changes.
  const appDialog = useAppDialog(() => `${productId}:${department?.id}`);
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const {
    currentProduct,
    currentProductId: productId,
    currentProductRecord,
    currentAccountId,
    currentAccountName,
    validationRevision,
  } = useProduct();
  const { departmentId: departmentIdParam } = useParams();
  const navigate = useNavigate();
  const workspace = getWorkspaceStyles(theme);
  const isDetail = departmentIdParam !== undefined;
  const requestedDepartmentId = parseEntityId(departmentIdParam);
  const copy = React.useMemo(() => buildDepartmentManagementCopy({ t, locale }), [locale, t]);

  const [activeSection, setActiveSection] = React.useState<DepartmentSection>('overview');
  const [openMemberMenuId, setOpenMemberMenuId] = React.useState<number | null>(null);
  const [retryCount, setRetryCount] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);

  const directory = useDepartmentDirectory({ productId, isDetail, requestedDepartmentId });
  const { selectedDepartment: department, fetchDepartments } = directory;
  const navigation = useDirectoryNavigation(
    '/crm/departments',
    isDetail,
    `${user?.userId}:${productId}`,
    directory.loading,
  );
  const scope = useAsyncScope(
    JSON.stringify([user?.userId, currentAccountId, productId, requestedDepartmentId, validationRevision]),
  );
  const { categories, fetchCategories, createCategory } = useDepartmentCategories(productId, copy.fetchError);
  const people = useProductPeople(productId, scope);
  const { fetchPeople } = people;
  const team = useDepartmentMembers({ productId, scope });
  const { members, fetchMembers, clearMembers } = team;
  const canManage = Boolean(user?.userId) && user?.userId === currentProductRecord?.managerUserId;

  React.useEffect(() => {
    if (!productId) return;
    void fetchDepartments();
    void fetchCategories();
    void fetchPeople();
  }, [fetchCategories, fetchDepartments, fetchPeople, productId, retryCount]);

  React.useEffect(() => {
    if (department?.id) void fetchMembers(department.id);
    else clearMembers();
  }, [fetchMembers, clearMembers, department?.id]);

  const filters = useDepartmentMemberFilters(members, scope.key);
  const picker = useMemberPicker({
    productId,
    department,
    canManage,
    people,
    members,
    membersFailed: Boolean(team.failure),
    scope,
    copy,
    fetchMembers,
    fetchDepartments,
    onAccessLost: team.revoke,
  });
  const memberActions = useDepartmentMemberActions({
    productId,
    department,
    canManage,
    scope,
    appDialog,
    copy,
    fetchMembers,
    fetchDepartments,
  });
  const editor = useDepartmentEditor({ productId, categories, createCategory, copy, fetchDepartments });
  const removal = useDepartmentRemoval({
    productId,
    departments: directory.departments,
    department,
    canManage,
    copy,
    onRemoved: () => {
      directory.clearSelectedDepartment();
      clearMembers();
      navigate(navigation.directoryHref, { replace: true });
    },
  });

  const refreshDirectory = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([fetchDepartments(), fetchCategories(), fetchPeople()]);
    } finally {
      setRefreshing(false);
    }
  };

  const openMemberPicker = () => {
    filters.setSearch('');
    picker.show();
  };

  const sectionLabels: Record<DepartmentSection, string> = {
    overview: copy.overview,
    members: team.loading || team.failure ? copy.members : `${copy.members} ${members.length}`,
    settings: copy.settings,
    audit: copy.audit,
  };

  const renderSection = (openDepartment: Department) => {
    switch (activeSection) {
      case 'overview':
        return (
          <DepartmentOverviewPanel
            department={openDepartment}
            canManage={canManage}
            copy={copy}
            onSelectSection={setActiveSection}
          />
        );
      case 'members':
        return (
          <DepartmentMembersPanel
            filters={filters}
            loading={team.loading}
            failure={team.failure}
            canManage={canManage}
            canAddMembers={picker.candidates.length > 0}
            openMenuUserId={openMemberMenuId}
            onOpenMenuChange={setOpenMemberMenuId}
            copy={copy}
            onRetry={() => void fetchMembers(openDepartment.id)}
            onAddMembers={openMemberPicker}
            onChangeRole={(member, role) => void memberActions.changeRole(member.userId, role)}
            onRemove={member => void memberActions.removeMember(member.userId)}
          />
        );
      case 'settings':
        return (
          <DepartmentSettingsPanel
            department={openDepartment}
            canManage={canManage}
            copy={copy}
            onEdit={() => editor.openEdit(openDepartment)}
            onDelete={removal.request}
          />
        );
      case 'audit':
        return (
          <div className="space-y-5">
            <SectionIntro theme={theme} title={copy.audit} subtitle={copy.auditSubtitle} />
            {productId ? (
              <ProductAuditLogTab
                productId={productId}
                departmentId={openDepartment.id}
                departmentName={openDepartment.name}
                scopeType="department"
                theme={theme}
                locale={locale}
              />
            ) : (
              <OperationalNote theme={theme} title={copy.audit} body={copy.auditNote} />
            )}
          </div>
        );
    }
  };

  const renderDetail = () => {
    if (directory.detailStatus !== 'ready' || !department) {
      return (
        <DirectoryDetailState
          theme={theme}
          status={directory.detailStatus}
          onRetry={() => setRetryCount(value => value + 1)}
        />
      );
    }
    const offerAddMembers = activeSection !== 'members' && picker.candidates.length > 0;
    return (
      <EnterpriseCard theme={theme} className="dm-detail-card overflow-hidden">
        <DepartmentDetailHeader
          department={department}
          members={members}
          loading={team.loading}
          unavailable={Boolean(team.failure)}
          isDark={theme === 'dark'}
          tr={locale === 'tr'}
          canManage={canManage}
          onEdit={() => editor.openEdit(department)}
          editLabel={copy.editDepartment}
          onAddMembers={
            offerAddMembers
              ? () => {
                  setActiveSection('members');
                  openMemberPicker();
                }
              : undefined
          }
          addMembersLabel={copy.addMembers}
        />
        <div>
          <nav className="dm-tabs" aria-label={copy.departmentTabsAria}>
            {SECTIONS.map(section => (
              <button
                key={section}
                type="button"
                onClick={() => setActiveSection(section)}
                aria-current={activeSection === section}
              >
                {sectionLabels[section]}
              </button>
            ))}
          </nav>
        </div>
        <div className="dm-detail-body">{renderSection(department)}</div>
      </EnterpriseCard>
    );
  };

  const directoryLoaded = !directory.loading && !directory.failure;

  return (
    <EnterprisePage
      scrollRef={navigation.rootRef}
      theme={theme}
      className="enterprise-admin department-workspace h-full overflow-y-auto px-4 py-4 sm:px-6"
    >
      {!isDetail && (
        <DepartmentDirectoryHeader
          loaded={directoryLoaded}
          empty={directoryLoaded && directory.departments.length === 0}
          refreshing={refreshing}
          canManage={canManage}
          copy={copy}
          onRefresh={() => void refreshDirectory()}
          onExport={() => downloadDepartments(directory.departments)}
          onCreate={editor.openCreate}
        />
      )}
      <div className={`admin-workspace ${isDetail ? 'admin-entity-page' : ''}`}>
        {!isDetail ? (
          <section className="dm-grid-region" aria-label={copy.listTitle}>
            <div ref={navigation.listRef}>
              <DepartmentDirectoryList
                departments={directory.departments}
                loading={directory.loading}
                failure={directory.failure}
                canManage={canManage}
                copy={copy}
                detailHref={item => navigation.detailHref(`/crm/products/${productId}/departments/${item.id}`)}
                onOpen={navigation.rememberPosition}
                onRetry={() => void fetchDepartments()}
                onCreate={editor.openCreate}
              />
            </div>
          </section>
        ) : (
          <div className="admin-detail space-y-4">
            <Link className="admin-back" to={navigation.directoryHref}>
              <span aria-hidden="true">←</span>
              {t('enterpriseUi.detail.backDepartments')}
            </Link>
            <div className={`text-xs ${workspace.textSecondary}`}>
              {[
                ...scopeTrail(currentAccountName, currentProduct),
                locale === 'tr' ? 'Departmanlar' : 'Departments',
                department?.name || t('enterpriseUi.detail.title'),
              ].join(' / ')}
            </div>
            {renderDetail()}
          </div>
        )}
      </div>

      <ConfirmationDialog
        open={removal.open}
        theme={theme}
        title={copy.deleteDepartment}
        description={copy.confirmDeleteDepartment}
        objectName={removal.objectName}
        onCancel={removal.cancel}
        onConfirm={removal.confirm}
      />
      {editor.dismiss.discardDialog}
      <DepartmentEditorModal editor={editor} copy={copy} />
      <MemberPickerModal
        open={picker.open && canManage && !team.failure}
        picker={picker}
        people={people}
        departmentName={department?.name}
        memberCount={members.length}
        loadingMembers={team.loading}
        copy={copy}
      />
    </EnterprisePage>
  );
};

export default ProductDepartmentManagement;
