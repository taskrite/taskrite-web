import React from 'react';
import { canManageMembersRole, findAuthorizedProductRole, normalizeProductRole } from '../config/productRoles';
import { errorStatus } from '../lib/api/errorShape';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '../lib/auth/sessionScope';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '../lib/auth/workspaceAuthorizationEvents';
import { useAuth } from './AuthContext';
import { useProduct } from './ProductContext';
import {
  deriveModeFromDepartment,
  loadWorkspaceAccess,
  NO_WORKSPACE_ACCESS,
  resolveAuthorizationStatus,
  type DepartmentRole,
  type WorkspaceAccess,
  type WorkspaceAuthorizationStatus,
  type WorkspaceExperienceMode,
} from './workspaceAccess';

export type { WorkspaceAuthorizationStatus, WorkspaceExperienceMode } from './workspaceAccess';

/** Answers that mean "not allowed here"; every other failure can be retried. */
const DENIED_STATUSES = [401, 403, 404];

function subscribeSession(notify: () => void) {
  window.addEventListener(SESSION_SCOPE_RESET_EVENT, notify);
  return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, notify);
}

interface WorkspaceExperienceContextValue {
  authorizationStatus: WorkspaceAuthorizationStatus;
  retryAuthorization: () => void;
  accessError?: boolean;
  departmentName: string;
  /** The member role inside departmentName: manager or member; empty when the user has no department. */
  departmentRole: DepartmentRole;
  experienceMode: WorkspaceExperienceMode;
  derivedMode: WorkspaceExperienceMode;
  setExperienceMode: (mode: WorkspaceExperienceMode | null) => void;
  productRoleName: string;
  canManageMembers: boolean;
  canAccessBilling: boolean;
  canAccessDeliveryControl: boolean;
  isRestrictedSupportUser: boolean;
  canAccessSmtpSettings: boolean;
  isLoading: boolean;
}

const WorkspaceExperienceContext = React.createContext<WorkspaceExperienceContextValue | undefined>(undefined);

const modeStorageKey = (productId: number) => `workspace_experience_mode_${productId}`;

function readStoredMode(productId: number) {
  try {
    return window.localStorage.getItem(modeStorageKey(productId)) as WorkspaceExperienceMode | null;
  } catch {
    /* View preference is optional. */
    return null;
  }
}

export const WorkspaceExperienceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentProductId,
    currentAccountId,
    canManageBilling,
    isLoading: productLoading,
    accountsLoading,
    loadError,
    accountsError,
    validationRevision,
  } = useProduct();
  const isProductLoading = productLoading || accountsLoading;
  const { user, authStatus } = useAuth();
  const sessionEpoch = React.useSyncExternalStore(subscribeSession, getSessionScopeVersion, getSessionScopeVersion);
  const [retryRevision, retry] = React.useReducer((revision: number) => revision + 1, 0);
  const [access, setAccess] = React.useState<WorkspaceAccess>(NO_WORKSPACE_ACCESS);
  const [derivedMode, setDerivedMode] = React.useState<WorkspaceExperienceMode>('general');
  const [experienceMode, setExperienceModeState] = React.useState<WorkspaceExperienceMode>('general');
  const [isLoading, setIsLoading] = React.useState(true);
  const [accessError, setAccessError] = React.useState(false);
  const [denied, setDenied] = React.useState(false);
  const scope = `${user?.userId}:${currentAccountId}:${currentProductId}`;
  const validationKey = React.useMemo(
    () => ({ scope, validationRevision, user, authStatus, sessionEpoch, retryRevision }),
    [scope, validationRevision, user, authStatus, sessionEpoch, retryRevision],
  );
  const [loadedFor, setLoadedFor] = React.useState<typeof validationKey | null>(null);
  const productsFailed = Boolean(loadError || accountsError);
  const authorizationStatus = resolveAuthorizationStatus({
    authStatus,
    hasUser: Boolean(user),
    productsLoading: isProductLoading,
    productsFailed,
    accessLoading: loadedFor !== validationKey || isLoading,
    accessFailed: accessError,
    denied,
  });
  const ready = authorizationStatus === 'authorized' && !!currentProductId;

  React.useEffect(() => {
    const invalidate = (event: Event) => {
      const productId = (event as CustomEvent<{ productId?: number }>).detail?.productId;
      if (productId === undefined || productId === currentProductId) retry();
    };
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
    return () => window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
  }, [currentProductId]);

  React.useEffect(() => {
    if (authStatus !== 'authenticated' || !user) return;
    if (isProductLoading) {
      setIsLoading(true);
      return;
    }
    if (loadError || accountsError) {
      setAccessError(true);
      setLoadedFor(validationKey);
      setIsLoading(false);
      return;
    }

    if (!currentProductId) {
      setAccessError(false);
      setLoadedFor(validationKey);
      setAccess(NO_WORKSPACE_ACCESS);
      setDerivedMode('general');
      setExperienceModeState('general');
      setIsLoading(false);
      return;
    }

    const productId = currentProductId;
    const userId = user.userId;
    const storedMode = readStoredMode(productId);
    let cancelled = false;

    const applyAccess = (nextAccess: WorkspaceAccess) => {
      const nextDerivedMode = deriveModeFromDepartment(nextAccess.departmentName);
      setAccess(nextAccess);
      setDerivedMode(nextDerivedMode);
      setExperienceModeState(storedMode || nextDerivedMode);
    };

    async function verifyAccess() {
      try {
        setIsLoading(true);
        setAccessError(false);
        const nextAccess = await loadWorkspaceAccess(productId, userId, () => !cancelled);
        if (!nextAccess) return;
        setDenied(false);
        applyAccess(nextAccess);
      } catch (error) {
        if (cancelled) return;
        setAccessError(true);
        setDenied(DENIED_STATUSES.includes(errorStatus(error) ?? 0));
        applyAccess(NO_WORKSPACE_ACCESS);
      } finally {
        if (!cancelled) {
          setLoadedFor(validationKey);
          setIsLoading(false);
        }
      }
    }

    void verifyAccess();

    return () => {
      cancelled = true;
    };
  }, [currentProductId, user, authStatus, isProductLoading, validationKey, loadError, accountsError]);

  const setExperienceMode = React.useCallback(
    (mode: WorkspaceExperienceMode | null) => {
      if (!currentProductId) return;

      const nextMode = mode ?? derivedMode;
      setExperienceModeState(nextMode);

      try {
        window.localStorage.setItem(modeStorageKey(currentProductId), nextMode);
      } catch {
        /* non-critical; safe to ignore */
      }
    },
    [currentProductId, derivedMode],
  );

  const canManageMembers = ready && canManageMembersRole(access.productRoleName, access.productRoles);
  const value = React.useMemo<WorkspaceExperienceContextValue>(
    () => ({
      authorizationStatus,
      retryAuthorization: retry,
      accessError: authorizationStatus === 'error' || authorizationStatus === 'unauthorized',
      departmentName: ready ? access.departmentName : '',
      departmentRole: ready ? access.departmentRole : '',
      experienceMode,
      derivedMode,
      setExperienceMode,
      productRoleName: ready ? normalizeProductRole(access.productRoleName, access.productRoles) : '',
      canManageMembers,
      canAccessBilling: canManageBilling === true,
      canAccessDeliveryControl: canManageMembers || (ready && access.canAccessDeliveryControl),
      isRestrictedSupportUser:
        ready &&
        findAuthorizedProductRole(access.productRoleName, access.productRoles)?.key.trim().toLowerCase() === 'other',
      canAccessSmtpSettings: canManageMembers,
      isLoading: authorizationStatus === 'initializing' || authorizationStatus === 'loading',
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- product and user switches must publish a new context value
    [
      authorizationStatus,
      access,
      canManageMembers,
      experienceMode,
      derivedMode,
      setExperienceMode,
      canManageBilling,
      ready,
      currentProductId,
      user,
    ],
  );

  return <WorkspaceExperienceContext.Provider value={value}>{children}</WorkspaceExperienceContext.Provider>;
};

export function useWorkspaceExperience() {
  const context = React.useContext(WorkspaceExperienceContext);

  if (!context) {
    throw new Error('useWorkspaceExperience must be used within WorkspaceExperienceProvider');
  }

  return context;
}

/** Same context, or null outside the provider (pages that only use it to enrich what they show). */
export function useOptionalWorkspaceExperience() {
  return React.useContext(WorkspaceExperienceContext);
}
