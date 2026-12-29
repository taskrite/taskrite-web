import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { AuthorizationBoundary, useAuthorizationScope } from '@/components/feedback/AuthorizationBoundary';
import { EnterpriseCard, EnterprisePage } from '@/components/layout/EnterpriseShell';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { useAppDialog } from '@/context/AppDialogContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import AccountPlanSummary from '@/features/accounts/components/AccountPlanSummary';
import WorkspaceAccountsPanel from '@/features/accounts/components/WorkspaceAccountsPanel';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { parseEntityId, useDirectoryNavigation } from '@/hooks/useDirectoryNavigation';
import { useProductRoles } from '@/hooks/useProductRoles';
import { translate } from '@/i18n';
import DirectoryDetailState from '../components/DirectoryDetailState';
import { InviteMemberModal } from '../components/InviteMemberModal';
import { MemberRoleModal } from '../components/MemberRoleModal';
import { MemberPermissionsModal } from '../components/permissions/MemberPermissionsModal';
import ProductAuditLogTab from '../components/ProductAuditLogTab';
import { ProductCatalog } from '../components/ProductCatalog';
import { ProductDirectoryHeader } from '../components/ProductDirectoryHeader';
import { ProductDirectoryList } from '../components/ProductDirectoryList';
import { ProductDrawerPanel } from '../components/ProductDrawerPanel';
import { ProductEditorModal } from '../components/ProductEditorModal';
import { ProductIntegrationHub } from '../components/ProductIntegrationHub';
import { ProductInvitationsPanel } from '../components/ProductInvitationsPanel';
import { InvitationDrawerList, ProductListCard, SectionIntro } from '../components/ProductManagementUi';
import { ProductMembersPanel } from '../components/ProductMembersPanel';
import { ProductSettingsPanel } from '../components/ProductSettingsPanel';
import { ProductDetailHeader, ProductOverview, ProductTabs } from '../components/ProductWorkspace';
import { useGitLabConnections } from '../hooks/useGitLabConnections';
import { useMemberActionMenu } from '../hooks/useMemberActionMenu';
import { useInvitationRevocation, useMemberRemoval } from '../hooks/useMemberConfirmations';
import { useMemberFilters } from '../hooks/useMemberFilters';
import { useMemberInvitation } from '../hooks/useMemberInvitation';
import { useMemberPermissions } from '../hooks/useMemberPermissions';
import { useMemberRoleChange } from '../hooks/useMemberRoleChange';
import { useMyInvitations } from '../hooks/useMyInvitations';
import { useProductDirectory } from '../hooks/useProductDirectory';
import { useProductEditor } from '../hooks/useProductEditor';
import { useProductInvitations } from '../hooks/useProductInvitations';
import { useProductQuota } from '../hooks/useProductQuota';
import { useProductSection } from '../hooks/useProductSection';
import { useProductTeam } from '../hooks/useProductTeam';
import { useScopedLock } from '../hooks/useScopedLock';
import { useSelectedProductData } from '../hooks/useSelectedProductData';
import type { TeamMember } from '../types';
import { buildProductManagementCopy } from '../utils/productManagementCopy';
import '@/styles/enterpriseAdmin.css';
import './productWorkspace.css';

/** Product directory (/crm/products) and the detail page of one product (/crm/products/:productId). */
const ProductManagement: React.FC = () => {
  // An open confirmation is dropped when the product, member, connection or permission scope it is about changes.
  const appDialog = useAppDialog(
    () => `${product?.id}:${permissions.member?.userId}:${canManage}:${gitLab.selectedKey}:${permissions.gitLab.scope}`,
  );
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { currentAccountId, currentAccountName, canManageBilling, validationRevision } = useProduct();
  const authorizationScope = useAuthorizationScope();
  const { productId: productIdParam } = useParams();
  const isDetail = productIdParam !== undefined;
  const workspace = getWorkspaceStyles(theme);
  const copy = React.useMemo(() => buildProductManagementCopy(t), [t]);
  const [companyCreateOpen, setCompanyCreateOpen] = React.useState(false);
  const [myInvitationsOpen, setMyInvitationsOpen] = React.useState(false);

  const { roles: productRoles, options: roleOptions } = useProductRoles();
  const quota = useProductQuota();
  const { refreshBilling } = quota;

  const directoryScope = `${user?.userId}:${currentAccountId}:${authorizationScope}`;
  const directory = useProductDirectory({
    isDetail,
    requestedProductId: parseEntityId(productIdParam),
    directoryScope,
  });
  const { selectedProduct: product, refreshInBackground, updateSignal } = directory;
  const canManage = product != null && Number(user?.userId) === Number(product.managerUserId);
  const navigation = useDirectoryNavigation(
    '/crm/products',
    isDetail,
    `${user?.userId}:${currentAccountId}`,
    directory.loadingProducts || directory.loadingSignals,
  );
  const [activeSection, setActiveSection] = useProductSection(canManage);

  // Everything below belongs to one product and its manager; a change of either drops drafts and running requests.
  const scope = useAsyncScope(
    JSON.stringify([authorizationScope, product?.id, product?.managerUserId, validationRevision]),
  );
  const team = useProductTeam(scope, productRoles);
  const invitations = useProductInvitations({
    scope,
    selectedProductId: product?.id,
    productRoles,
    isDetail,
    onDetailFailure: directory.setDetailStatus,
    updateSignal,
  });
  const gitLab = useGitLabConnections({
    product,
    canManage,
    operationScope: `${authorizationScope}:${product?.id}:${product?.managerUserId}:${validationRevision}`,
    appDialog,
    copy,
    updateSignal,
  });
  const myInvitations = useMyInvitations({ copy, productRoles, refreshProducts: refreshInBackground });
  useSelectedProductData({ product, retryCount: directory.retryCount, team, invitations, gitLab });

  const editor = useProductEditor({
    directoryScope,
    scope,
    teamMembers: team.members,
    copy,
    canCreate: quota.canCreateProduct,
    limitReached: quota.productLimitReached,
    limitMessage: quota.productLimitMessage,
    refreshDirectory: refreshInBackground,
    retryDirectory: directory.retry,
    refreshBilling,
  });

  const canEditMember = (member: TeamMember) =>
    canManage && member.productId === product?.id && Number(member.userId) !== Number(user?.userId);
  const mutationLock = useScopedLock(scope.key);
  const menu = useMemberActionMenu(scope.key);
  const filters = useMemberFilters(team.members, scope.key);
  const invitation = useMemberInvitation({
    product,
    canManage,
    scope,
    mutationLock,
    copy,
    fetchInvitations: invitations.fetchInvitations,
    refreshBilling,
  });
  const revocation = useInvitationRevocation({
    product,
    canManage,
    fetchInvitations: invitations.fetchInvitations,
    refreshBilling,
  });
  const roleChange = useMemberRoleChange({
    product,
    canEditMember,
    productRoles,
    scope,
    mutationLock,
    onOpen: menu.close,
    restoreFocus: menu.restoreFocus,
    fetchTeam: team.fetchTeam,
  });
  const removal = useMemberRemoval({
    product,
    canManage,
    teamMembers: team.members,
    scope,
    copy,
    fetchTeam: team.fetchTeam,
    refreshDirectory: refreshInBackground,
  });
  const permissions = useMemberPermissions({
    product,
    canManage,
    canEditMember,
    gitLabConfigs: gitLab.configs,
    scope,
    appDialog,
    copy,
    onOpen: menu.close,
    restoreFocus: menu.restoreFocus,
  });

  const accessFailed = Boolean(team.failure || gitLab.failure);
  const detailLoading = team.loading || gitLab.loading || directory.loadingProducts;
  const boundaryStatus = () => {
    if (isDetail && accessFailed) return 'denied';
    if (isDetail && detailLoading) return 'pending';
    return 'allowed';
  };

  const renderDirectory = () => (
    <section
      className="pm-grid-region"
      aria-label={copy.productsTab}
      aria-busy={directory.loadingProducts || directory.loadingSignals}
    >
      <div ref={navigation.listRef}>
        <ProductDirectoryList
          products={directory.products}
          loading={directory.loadingProducts}
          failure={directory.listFailure}
          canCreateProduct={quota.canCreateProduct}
          copy={copy}
          onRetry={directory.retry}
          onCreateProduct={editor.openCreate}
        >
          <ProductCatalog
            key={directoryScope}
            products={directory.products}
            locale={locale}
            renderProduct={item => (
              <ProductListCard
                key={item.id}
                theme={theme}
                locale={locale}
                product={item}
                signal={directory.getSignal(item.id)}
                href={navigation.detailHref('/crm/products/' + item.id)}
                onClick={navigation.rememberPosition}
                onAddDescription={Number(user?.userId) === item.managerUserId ? () => editor.openEdit(item) : undefined}
                copy={{
                  owner: copy.manager,
                  integrations: copy.integrations,
                  active: copy.active,
                  inactive: copy.inactive,
                }}
              />
            )}
          />
        </ProductDirectoryList>
      </div>
    </section>
  );

  const renderSection = (openProduct: NonNullable<typeof product>) => {
    const editProduct = () => editor.openEdit(openProduct);
    switch (activeSection) {
      case 'overview':
        return (
          <ProductOverview
            product={openProduct}
            theme={theme}
            locale={locale}
            copy={copy}
            signal={directory.getSignal(openProduct.id)}
            memberCount={openProduct.teamSize}
            canManage={canManage}
            onEdit={editProduct}
            onSelect={setActiveSection}
          />
        );
      case 'members':
        return (
          <ProductMembersPanel
            members={team.members}
            filters={filters}
            loading={team.loading}
            failure={team.failure}
            onRetry={() => void team.fetchTeam(openProduct)}
            menu={menu}
            copy={copy}
            canManage={canManage}
            canEditMember={canEditMember}
            onInvite={invitation.show}
            onChangeRole={roleChange.open}
            onEditPermissions={permissions.open}
            onRemove={removal.request}
          />
        );
    }
    if (!canManage) return null;
    switch (activeSection) {
      case 'invitations':
        return (
          <ProductInvitationsPanel
            pending={invitations.pending}
            history={invitations.history}
            sending={invitation.sending}
            resending={invitation.resending}
            onInvite={invitation.show}
            onResend={target => void invitation.resend(target)}
            onRevoke={revocation.request}
            copy={copy}
          />
        );
      case 'integrations':
        return (
          <ProductIntegrationHub
            key={scope.key}
            productId={openProduct.id}
            theme={theme}
            locale={locale}
            canManage={canManage}
            configs={gitLab.configs}
            selectedConfig={gitLab.selectedConfig}
            form={gitLab.form}
            onFormChange={gitLab.setForm}
            loading={gitLab.loading}
            saving={gitLab.saving}
            deleting={gitLab.deleting}
            failure={gitLab.failure}
            onSelect={gitLab.select}
            onNew={gitLab.startNew}
            onClearDraft={gitLab.clearDraft}
            onSave={gitLab.save}
            onDisconnect={gitLab.disconnect}
            onRetry={() => void gitLab.load(openProduct.id, { force: true })}
          />
        );
      case 'settings':
        return (
          <ProductSettingsPanel
            product={openProduct}
            copy={copy}
            onEdit={editProduct}
            onSelectSection={setActiveSection}
          />
        );
      case 'audit':
        return (
          <div className="space-y-4">
            <SectionIntro title={copy.audit} subtitle={copy.auditSubtitle} theme={theme} />
            <ProductAuditLogTab productId={openProduct.id} theme={theme} locale={locale} />
          </div>
        );
    }
  };

  const renderDetail = () => {
    if (directory.detailStatus !== 'ready' || !product) {
      return <DirectoryDetailState theme={theme} status={directory.detailStatus} onRetry={directory.retry} />;
    }
    const signal = directory.getSignal(product.id);
    const managerTabs = [
      {
        id: 'invitations' as const,
        label: copy.invitations,
        count: signal.invitationsLoaded ? invitations.pending.length : '—',
      },
      {
        id: 'integrations' as const,
        label: copy.integrations,
        count: signal.gitlabLoaded ? signal.gitlabConnections : '—',
      },
      { id: 'settings' as const, label: copy.settings },
      { id: 'audit' as const, label: copy.audit },
    ];
    return (
      <EnterpriseCard
        theme={theme}
        className={`pm-detail-card ${menu.openMemberId ? 'overflow-visible' : 'overflow-hidden'}`}
      >
        <ProductDetailHeader
          product={product}
          theme={theme}
          locale={locale}
          copy={copy}
          onEdit={canManage ? () => editor.openEdit(product) : undefined}
        />
        <ProductTabs
          active={activeSection}
          onSelect={setActiveSection}
          label={copy.productTabsAria}
          items={[
            { id: 'overview', label: copy.overview },
            { id: 'members', label: copy.members, count: team.members.length },
            ...(canManage ? managerTabs : []),
          ]}
        />
        <div
          className="pm-tab-body"
          role="tabpanel"
          id="product-tab-panel"
          aria-labelledby={'product-tab-' + activeSection}
          tabIndex={0}
        >
          {renderSection(product)}
        </div>
      </EnterpriseCard>
    );
  };

  return (
    <AuthorizationBoundary
      scope={authorizationScope}
      status={boundaryStatus()}
      fallback={
        <DirectoryDetailState theme={theme} status={accessFailed ? 'error' : 'loading'} onRetry={directory.retry} />
      }
    >
      <EnterprisePage
        scrollRef={navigation.rootRef}
        theme={theme}
        className="enterprise-admin product-workspace h-full overflow-y-auto px-4 py-4 sm:px-6"
      >
        {!isDetail && (
          <>
            <ProductDirectoryHeader
              productCount={directory.loadingProducts || directory.listFailure ? null : directory.products.length}
              invitationCount={myInvitations.pendingCount}
              canCreateProduct={quota.canCreateProduct}
              productLimitMessage={
                quota.productLimitReached && quota.hasCreationRight ? quota.productLimitMessage : null
              }
              copy={copy}
              onShowInvitations={() => setMyInvitationsOpen(true)}
              onCreateWorkspace={() => setCompanyCreateOpen(true)}
              onCreateProduct={editor.openCreate}
            />
            <WorkspaceAccountsPanel
              createOpen={companyCreateOpen}
              onCreateOpenChange={setCompanyCreateOpen}
              hideCreateAction
              hideSwitcher
            />
            {canManageBilling && quota.billing && (
              <AccountPlanSummary
                overview={quota.billing}
                accountName={currentAccountName}
                atProductLimit={quota.productLimitReached}
              />
            )}
          </>
        )}
        <div className={'admin-workspace ' + (isDetail ? 'admin-entity-page' : '')}>
          {!isDetail ? (
            renderDirectory()
          ) : (
            <div className="admin-detail pm-detail space-y-4">
              <Link className="admin-back" to={navigation.directoryHref}>
                <span aria-hidden="true">←</span>
                {t('enterpriseUi.detail.backProducts')}
              </Link>
              <div className={`text-xs ${workspace.textSecondary}`}>
                {copy.productsTab} / {product?.name || t('enterpriseUi.detail.title')}
              </div>
              {renderDetail()}
            </div>
          )}
        </div>

        <ProductDrawerPanel
          theme={theme}
          open={myInvitationsOpen}
          title={copy.pendingInvitations}
          subtitle={copy.myInvitationsSubtitle}
          onClose={() => setMyInvitationsOpen(false)}
        >
          {myInvitationsOpen ? (
            <InvitationDrawerList
              theme={theme}
              locale={locale}
              loading={myInvitations.loading}
              invitations={myInvitations.invitations}
              emptyTitle={copy.myInvitesEmpty}
              emptyDescription={copy.myInvitationsSubtitle}
              copy={copy}
              onAccept={invitationId => void myInvitations.accept(invitationId)}
              onReject={invitationId => void myInvitations.reject(invitationId)}
              inviterName={received => team.members.find(member => member.userId === received.invitedByUserId)?.name}
            />
          ) : null}
        </ProductDrawerPanel>

        <ConfirmationDialog
          open={revocation.open}
          theme={theme}
          title={translate(locale, 'ui.productManagement.revokeInvitationTitle')}
          description={translate(locale, 'ui.productManagement.revokeInvitationDescription')}
          objectName={revocation.objectName}
          confirmLabel={translate(locale, 'ui.productManagement.revokeInvitation')}
          onCancel={revocation.cancel}
          onConfirm={revocation.confirm}
        />
        <ConfirmationDialog
          open={removal.open}
          theme={theme}
          title={copy.confirmRemove}
          description={
            locale === 'tr' ? 'Bu üyenin ürüne erişimi kaldırılacak.' : 'This member will lose access to the product.'
          }
          objectName={removal.objectName}
          onCancel={removal.cancel}
          onConfirm={removal.confirm}
        />
        {editor.dismiss.discardDialog}
        <ProductEditorModal editor={editor} copy={copy} />
        <InviteMemberModal
          open={invitation.open && canManage}
          invitation={invitation}
          productName={product?.name}
          roleOptions={roleOptions}
          userLimit={quota.userLimit}
          copy={copy}
        />
        <MemberRoleModal
          open={!!roleChange.member && canManage}
          roleChange={roleChange}
          roleOptions={roleOptions}
          copy={copy}
        />
        <MemberPermissionsModal
          open={!!permissions.member && canManage}
          editor={permissions}
          productName={product?.name}
          copy={copy}
        />
      </EnterprisePage>
    </AuthorizationBoundary>
  );
};

export default ProductManagement;
