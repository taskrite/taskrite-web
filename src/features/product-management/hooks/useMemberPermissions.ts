import React from 'react';
import type { useAppDialog } from '@/context/AppDialogContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useLatestRequest, type useAsyncScope } from '@/hooks/useAsyncScope';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { errorStatus } from '@/lib/api/errorShape';
import {
  fetchProductTeamMemberGitLabPermissionsResponse,
  fetchProductTeamMemberPermissionsResponse,
  updateProductTeamMemberGitLabPermissionsResponse,
  updateProductTeamMemberPermissionsResponse,
} from '../api/productManagementApi';
import { parseGitLabPermissions, parseMemberPermissions } from '../api/productMemberAdapters';
import type {
  GitLabEffectivePermission,
  GitLabIntegrationConfig,
  PermissionTabId,
  Product,
  ProductMemberPermissions,
  RequestFailure,
  TeamMember,
} from '../types';
import {
  ALL_GITLAB_PERMISSION_KEYS,
  GITLAB_PERMISSION_GROUPS,
  PRODUCT_PERMISSION_SCOPE,
  permissionScopeConfigId,
  type GitLabPermissionStates,
} from '../utils/gitLabPermissions';
import type { ProductManagementCopy } from '../utils/productManagementCopy';

const NO_PERMISSIONS: ProductMemberPermissions = {
  canDeleteTasks: false,
  canManageSprints: false,
  canEditOtherTasks: false,
  canAccessDeliveryControl: false,
  canAssignSupportTickets: false,
};

const FIRST_GROUP_EXPANDED = { [GITLAB_PERMISSION_GROUPS[0].id]: true };

/** Statuses after which the member or the right to manage them is gone, so the draft must not stay on screen. */
const isAccessLost = (status: number | undefined) =>
  status === 401 || status === 403 || status === 404 || status === 410;

/**
 * Permission editor of one team member: product rights and GitLab rights (product default or per repository).
 * Both parts are saved by one action, product rights first.
 */
export function useMemberPermissions({
  product,
  canManage,
  canEditMember,
  gitLabConfigs,
  scope,
  appDialog,
  copy,
  onOpen,
  restoreFocus,
}: {
  product: Product | null;
  canManage: boolean;
  canEditMember: (member: TeamMember) => boolean;
  gitLabConfigs: GitLabIntegrationConfig[];
  scope: ReturnType<typeof useAsyncScope>;
  appDialog: ReturnType<typeof useAppDialog>;
  copy: ProductManagementCopy;
  onOpen: () => void;
  restoreFocus: () => void;
}) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const productId = product?.id;
  const [member, setMember] = React.useState<TeamMember | null>(null);
  const [activeTab, setActiveTab] = React.useState<PermissionTabId>('task-management');
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [failure, setFailure] = React.useState<RequestFailure | null>(null);
  const [saveError, setSaveError] = React.useState('');
  const [retryCount, setRetryCount] = React.useState(0);

  const [productPermissions, setProductPermissions] = React.useState(NO_PERMISSIONS);
  const [gitLabScope, setGitLabScope] = React.useState<string>(PRODUCT_PERMISSION_SCOPE);
  const [gitLabStates, setGitLabStates] = React.useState<GitLabPermissionStates>({});
  const [effectivePermissions, setEffectivePermissions] = React.useState<GitLabEffectivePermission[]>([]);
  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>(FIRST_GROUP_EXPANDED);
  const [showEffectivePreview, setShowEffectivePreview] = React.useState(false);
  // Last values known to be stored on the server; the draft is compared with them.
  const savedProductPermissions = React.useRef(NO_PERMISSIONS);
  const savedGitLabStates = React.useRef<GitLabPermissionStates>({});

  const permissionRequest = useLatestRequest(scope);
  // Every opening or closing of the editor starts a generation; answers of an earlier one are ignored.
  const editorGeneration = React.useRef(0);
  const productPermissionsGeneration = React.useRef(0);
  const saveLock = React.useRef<number | null>(null);

  const repositories = React.useMemo(
    () => gitLabConfigs.filter(config => Number.isFinite(Number(config.id)) && Number(config.id) > 0),
    [gitLabConfigs],
  );
  const productDirty = (Object.keys(productPermissions) as Array<keyof ProductMemberPermissions>).some(
    key => productPermissions[key] !== savedProductPermissions.current[key],
  );
  const gitLabDirty = ALL_GITLAB_PERMISSION_KEYS.some(key => gitLabStates[key] !== savedGitLabStates.current[key]);
  const dirty = productDirty || gitLabDirty;

  const closeEditor = React.useCallback(() => {
    editorGeneration.current += 1;
    permissionRequest.cancel();
    saveLock.current = null;
    setMember(null);
    setSaving(false);
    setFailure(null);
    setSaveError('');
    setGitLabStates({});
    setEffectivePermissions([]);
  }, [permissionRequest]);

  React.useLayoutEffect(() => {
    closeEditor();
  }, [closeEditor, scope.key]);

  const open = (target: TeamMember) => {
    if (!canEditMember(target)) return;
    editorGeneration.current += 1;
    onOpen();
    setMember(target);
    setActiveTab('task-management');
    setGitLabScope(PRODUCT_PERMISSION_SCOPE);
    setGitLabStates({});
    savedGitLabStates.current = {};
    setEffectivePermissions([]);
    setExpandedGroups(FIRST_GROUP_EXPANDED);
    setShowEffectivePreview(false);
    setFailure(null);
    setSaveError('');
    setLoading(true);
  };

  React.useEffect(() => {
    if (!member || !productId || !canManage) return;
    const request = permissionRequest.begin();
    const generation = editorGeneration.current;
    setLoading(true);
    setFailure(null);
    setEffectivePermissions([]);

    const loadProductPermissions = async () => {
      const response = await fetchProductTeamMemberPermissionsResponse(productId, member.userId, request.signal);
      await ensureApiSuccess(response, 'product.manage');
      const loaded = parseMemberPermissions(await response.json());
      if (!request.isCurrent()) return;
      savedProductPermissions.current = loaded;
      setProductPermissions(loaded);
    };
    const loadGitLabPermissions = async () => {
      const configId = permissionScopeConfigId(gitLabScope);
      if (configId === undefined) return;
      const response = await fetchProductTeamMemberGitLabPermissionsResponse(
        productId,
        member.userId,
        configId,
        request.signal,
      );
      await ensureApiSuccess(response, 'product.manage');
      const data = await response.json().catch(() => ({}));
      const { states, effective } = parseGitLabPermissions(data, configId === null ? 'deny' : 'inherit');
      if (!request.isCurrent()) return;
      setGitLabStates(states);
      savedGitLabStates.current = states;
      setEffectivePermissions(effective);
    };
    const load = async () => {
      try {
        // Switching the GitLab scope reloads only the GitLab part, so a product draft survives it.
        if (productPermissionsGeneration.current !== generation) {
          await loadProductPermissions();
          if (!request.isCurrent()) return;
          productPermissionsGeneration.current = generation;
        }
        await loadGitLabPermissions();
      } catch (error) {
        if (request.isCurrent()) {
          const status = errorStatus(error);
          if (isAccessLost(status)) productPermissionsGeneration.current = 0;
          setFailure({ status });
        }
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    };
    void load();
    return permissionRequest.cancel;
  }, [permissionRequest, retryCount, member, productId, canManage, gitLabScope]);

  const requestClose = () =>
    appDialog.guard(async () => {
      if (saveLock.current !== null) return;
      if (
        !loading &&
        !failure &&
        dirty &&
        !(await appDialog.confirm({ description: copy.discardUnsavedPermissionsConfirm, variant: 'danger' }))
      )
        return;
      closeEditor();
      restoreFocus();
    }, undefined);

  const changeGitLabScope = (nextScope: string) =>
    appDialog.guard(async () => {
      if (loading || saveLock.current !== null || nextScope === gitLabScope) return;
      if (nextScope !== PRODUCT_PERMISSION_SCOPE && !repositories.some(config => String(config.id) === nextScope))
        return;
      if (
        gitLabDirty &&
        !(await appDialog.confirm({ description: copy.discardUnsavedGitLabPermissionsConfirm, variant: 'danger' }))
      )
        return;
      permissionRequest.cancel();
      setLoading(true);
      setSaveError('');
      setGitLabScope(nextScope);
      setShowEffectivePreview(false);
    }, undefined);

  const save = async () => {
    if (!product || !member || !canEditMember(member) || loading || failure || saveLock.current !== null || !dirty)
      return;
    const generation = editorGeneration.current;
    const ownsScope = scope.capture();
    const isCurrent = () => ownsScope() && editorGeneration.current === generation;
    saveLock.current = generation;
    setSaving(true);
    setSaveError('');
    let productSaved = false;
    try {
      if (productDirty) {
        const response = await updateProductTeamMemberPermissionsResponse(
          product.id,
          member.userId,
          productPermissions,
        );
        await ensureApiSuccess(response, 'product.manage');
        if (!isCurrent()) return;
        savedProductPermissions.current = productPermissions;
        productSaved = true;
      }
      if (gitLabDirty) {
        const response = await updateProductTeamMemberGitLabPermissionsResponse(
          product.id,
          member.userId,
          permissionScopeConfigId(gitLabScope),
          {
            permissions: ALL_GITLAB_PERMISSION_KEYS.map(permission => ({
              permission,
              state: gitLabStates[permission],
            })),
          },
        );
        await ensureApiSuccess(response, 'product.manage');
        if (!isCurrent()) return;
        savedGitLabStates.current = { ...gitLabStates };
      }
      addNotification(copy.permissionsUpdated, 'success');
      closeEditor();
      restoreFocus();
    } catch (error) {
      if (!isCurrent()) return;
      const status = errorStatus(error);
      if (isAccessLost(status)) {
        permissionRequest.cancel();
        productPermissionsGeneration.current = 0;
        setGitLabStates({});
        setEffectivePermissions([]);
        setFailure({ status });
      } else {
        const message = getApiErrorMessage(error, { locale, operation: 'product.manage' });
        setSaveError(productSaved ? `${t('adminWave.productSavedGitLabFailed')} ${message}` : message);
      }
    } finally {
      if (isCurrent()) {
        saveLock.current = null;
        setSaving(false);
      }
    }
  };

  return {
    member,
    activeTab,
    setActiveTab,
    loading,
    saving,
    failure,
    saveError,
    dirty,
    open,
    requestClose,
    retry: () => setRetryCount(value => value + 1),
    save,
    product: {
      values: productPermissions,
      savedValues: savedProductPermissions.current,
      dirty: productDirty,
      change: (key: keyof ProductMemberPermissions, allowed: boolean) =>
        setProductPermissions(current => ({ ...current, [key]: allowed })),
    },
    gitLab: {
      scope: gitLabScope,
      changeScope: changeGitLabScope,
      repositories,
      states: gitLabStates,
      savedStates: savedGitLabStates.current,
      dirty: gitLabDirty,
      changeState: (key: string, state: GitLabPermissionStates[string]) =>
        setGitLabStates(current => ({ ...current, [key]: state })),
      expandedGroups,
      setGroupExpanded: (groupId: string, expanded: boolean) =>
        setExpandedGroups(current => ({ ...current, [groupId]: expanded })),
      effectivePermissions,
      showEffectivePreview,
      toggleEffectivePreview: () => setShowEffectivePreview(current => !current),
    },
  };
}

export type MemberPermissionsEditor = ReturnType<typeof useMemberPermissions>;
