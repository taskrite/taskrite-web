import * as React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';

export type GitLabPermissionKey =
  | 'gitlab.repository.view'
  | 'gitlab.mr.view'
  | 'gitlab.mr.create'
  | 'gitlab.mr.comment'
  | 'gitlab.mr.review'
  | 'gitlab.mr.merge'
  | 'gitlab.mr.close'
  | 'gitlab.pipeline.view'
  | 'gitlab.pipeline.logs.view'
  | 'gitlab.pipeline.retry'
  | 'gitlab.pipeline.cancel'
  | 'gitlab.pipeline.play'
  | 'gitlab.artifact.view'
  | 'gitlab.artifact.download'
  | 'gitlab.task.link'
  | 'gitlab.task.unlink'
  | 'gitlab.integration.manage'
  | 'gitlab.permissions.manage';

export interface GitLabEffectivePermission {
  permission: GitLabPermissionKey;
  allowed: boolean;
  state: 'inherit' | 'allow' | 'deny';
  source: 'repository' | 'product' | 'default';
  configId?: number | null;
}

export function useGitLabPermissions(productId?: number | null, configId?: number | null) {
  const [permissions, setPermissions] = React.useState<GitLabEffectivePermission[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const scope = `${productId || 0}:${configId || 0}`;
  const [resolvedScope, setResolvedScope] = React.useState<string | null>(null);
  const generation = React.useRef(0);

  const refresh = React.useCallback(async () => {
    const request = ++generation.current;
    setResolvedScope(null);
    if (!productId) {
      setPermissions([]);
      setError(null);
      return;
    }

    setLoading(true);
    try {
      const response = await authFetch(API_URLS.productGitLabEffectivePermissions(productId, configId));
      if (request !== generation.current) return;
      if (!response.ok) {
        setPermissions([]);
        setError(response.status === 403 ? 'access-denied' : 'load-failed');
        return;
      }

      const data = await response.json().catch(() => null);
      if (request !== generation.current) return;
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setPermissions(items);
      setError(null);
      setResolvedScope(scope);
    } catch {
      if (request !== generation.current) return;
      setPermissions([]);
      setError('load-failed');
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [configId, productId, scope]);

  React.useEffect(() => {
    void refresh();
    return () => {
      generation.current += 1;
    };
  }, [refresh]);

  const can = React.useCallback(
    (permission: GitLabPermissionKey) =>
      resolvedScope === scope && !loading && permissions.some(item => item.permission === permission && item.allowed),
    [permissions, resolvedScope, scope, loading],
  );

  return { permissions, loading, error, can, refresh };
}
