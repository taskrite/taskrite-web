import React from 'react';
import { isSaaSDeployment } from '@/config/deployment';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import type { Product } from '../types';
import type { useGitLabConnections } from './useGitLabConnections';
import type { useProductInvitations } from './useProductInvitations';
import type { useProductTeam } from './useProductTeam';

/** Loads team, invitations and GitLab connections when a product is opened, and again when its data may be stale. */
export function useSelectedProductData({
  product,
  retryCount,
  team: { fetchTeam, clearTeam },
  invitations: { fetchInvitations, clearInvitations },
  gitLab: { load: loadGitLab, cancelLoad: cancelGitLabLoad, reset: resetGitLab },
}: {
  product: Product | null;
  retryCount: number;
  team: Pick<ReturnType<typeof useProductTeam>, 'fetchTeam' | 'clearTeam'>;
  invitations: Pick<ReturnType<typeof useProductInvitations>, 'fetchInvitations' | 'clearInvitations'>;
  gitLab: Pick<ReturnType<typeof useGitLabConnections>, 'load' | 'cancelLoad' | 'reset'>;
}) {
  const currentUserId = useAuth().user?.userId;
  const { currentAccountId, accountsLoading, isLoading: workspacesLoading, validationRevision } = useProduct();
  const loadedScope = React.useRef<string | null>(null);

  React.useLayoutEffect(() => {
    if (workspacesLoading || (isSaaSDeployment && accountsLoading)) return;
    if (!product) {
      loadedScope.current = null;
      resetGitLab();
      clearTeam();
      clearInvitations();
      return;
    }
    void fetchTeam(product);
    void fetchInvitations(product);
    const scope = `${currentUserId}:${currentAccountId}:${product.id}`;
    // The same product again (focus, retry, saved changes): refresh without discarding an open GitLab draft.
    const background = loadedScope.current === scope;
    loadedScope.current = scope;
    if (!background) resetGitLab();
    void loadGitLab(product.id, { force: background, preserveDraft: background });
    return cancelGitLabLoad;
  }, [
    product,
    fetchTeam,
    clearTeam,
    fetchInvitations,
    clearInvitations,
    loadGitLab,
    cancelGitLabLoad,
    resetGitLab,
    workspacesLoading,
    accountsLoading,
    currentUserId,
    currentAccountId,
    retryCount,
    validationRevision,
  ]);
}
