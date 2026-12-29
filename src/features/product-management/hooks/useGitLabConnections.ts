import React from 'react';
import { dialogCopy, type useAppDialog } from '@/context/AppDialogContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { errorStatus } from '@/lib/api/errorShape';
import {
  createEmptyGitLabForm,
  getGitLabConfigKey,
  mapGitLabConfigToForm,
  normalizeGitLabConfigs,
} from '../api/productManagementAdapters';
import {
  deleteProductGitLabConfigResponse,
  fetchProductGitLabConfigResponse,
  saveProductGitLabConfigResponse,
} from '../api/productManagementApi';
import type { GitLabFormState, GitLabIntegrationConfig, Product, RequestFailure } from '../types';
import {
  buildGitLabConfigPayload,
  gitLabConnectionSignal,
  gitLabFormErrors,
  pickGitLabConfig,
  type PreferredGitLabConfig,
} from '../utils/gitLabConfiguration';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import type { ProductOpsSignal } from '../utils/productManagementViewModel';

/** Selection key of a connection that has not been saved yet. */
const NEW_CONFIG_KEY = 'new';

type LoadOptions = {
  /** Ask the server even when an earlier answer said the product has no connection. */
  force?: boolean;
  preserveDraft?: boolean;
  preferredConfig?: PreferredGitLabConfig | null;
};

/**
 * GitLab connections of the opened product and the draft of the one being edited.
 * `operationScope` names the user, product and membership a save or removal belongs to; when it changes while
 * the request runs, its outcome is ignored.
 */
export function useGitLabConnections({
  product,
  canManage,
  operationScope,
  appDialog,
  copy,
  updateSignal,
}: {
  product: Product | null;
  canManage: boolean;
  operationScope: string;
  appDialog: ReturnType<typeof useAppDialog>;
  copy: ProductManagementCopy;
  updateSignal: (productId: number, changes: Partial<ProductOpsSignal>) => void;
}) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [configs, setConfigs] = React.useState<GitLabIntegrationConfig[]>([]);
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<GitLabFormState>(createEmptyGitLabForm);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [failure, setFailure] = React.useState<RequestFailure | null>(null);

  const loadRequest = React.useRef(0);
  const unconnectedProductIds = React.useRef<Set<number>>(new Set());
  const mutationLock = React.useRef(false);
  const operationScopeRef = React.useRef('');
  operationScopeRef.current = operationScope;
  const pageAlive = React.useRef(true);
  React.useEffect(() => {
    pageAlive.current = true;
    return () => {
      pageAlive.current = false;
    };
  }, []);
  const selectedKeyRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    selectedKeyRef.current = selectedKey;
  }, [selectedKey]);

  const selectedConfig = React.useMemo(() => {
    if (!selectedKey || selectedKey === NEW_CONFIG_KEY) return null;
    return configs.find(config => getGitLabConfigKey(config) === selectedKey) ?? null;
  }, [configs, selectedKey]);

  const clearDraft = React.useCallback(() => {
    setForm(createEmptyGitLabForm());
    setSelectedKey(null);
  }, []);

  const reset = React.useCallback(() => {
    clearDraft();
    setConfigs([]);
  }, [clearDraft]);

  const load = React.useCallback(
    async (productId: number, options?: LoadOptions) => {
      const request = ++loadRequest.current;
      const isCurrent = () => request === loadRequest.current;
      const showConfigs = (loaded: GitLabIntegrationConfig[]) => {
        setConfigs(loaded);
        updateSignal(productId, gitLabConnectionSignal(loaded));
      };
      const showNotConnected = () => {
        unconnectedProductIds.current.add(productId);
        showConfigs([]);
        if (!options?.preserveDraft) reset();
      };

      setFailure(null);
      if (!options?.force && unconnectedProductIds.current.has(productId)) {
        reset();
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const response = await fetchProductGitLabConfigResponse(productId);
        if (!isCurrent()) return;
        if (response.status === 204) {
          showNotConnected();
          return;
        }
        await ensureApiSuccess(response, 'product.manage');
        const data = await response.json().catch(() => null);
        if (!isCurrent()) return;
        const loaded = normalizeGitLabConfigs(data, productId);
        if (loaded.length === 0) {
          showNotConnected();
          return;
        }
        unconnectedProductIds.current.delete(productId);
        showConfigs(loaded);
        // Focus revalidation refreshes metadata without turning a new drawer draft into an edit.
        if (options?.preserveDraft) return;
        const next = pickGitLabConfig(loaded, options?.preferredConfig, selectedKeyRef.current);
        setSelectedKey(getGitLabConfigKey(next));
        setForm(mapGitLabConfigToForm(next));
      } catch (error) {
        if (!isCurrent()) return;
        setFailure({ status: errorStatus(error) });
        if (errorStatus(error) === 403) reset();
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [reset, updateSignal],
  );

  /** Drops the answer of a running load, for example because another product was opened. */
  const cancelLoad = React.useCallback(() => {
    loadRequest.current++;
  }, []);

  const select = React.useCallback((config: GitLabIntegrationConfig) => {
    setSelectedKey(getGitLabConfigKey(config));
    setForm(mapGitLabConfigToForm(config));
  }, []);

  const startNew = React.useCallback(() => {
    setSelectedKey(NEW_CONFIG_KEY);
    setForm(createEmptyGitLabForm());
  }, []);

  const captureOperation = () => {
    const scope = operationScopeRef.current;
    return () => pageAlive.current && scope === operationScopeRef.current;
  };

  const assertAccepted = async (response: Response) => {
    if (response.ok) return;
    if (response.status === 401 || response.status === 403) setFailure({ status: response.status });
    await ensureApiSuccess(response, 'product.manage');
  };

  const forgetToken = () => setForm(previous => ({ ...previous, personalAccessToken: '' }));

  const save = async (): Promise<boolean> => {
    if (!product || !canManage || mutationLock.current) return false;
    if (Object.keys(gitLabFormErrors(form, selectedConfig)).length) {
      addNotification(copy.fillAllFields, 'error');
      return false;
    }
    const isCurrent = captureOperation();
    mutationLock.current = true;
    setSaving(true);
    try {
      const response = await saveProductGitLabConfigResponse(
        product.id,
        buildGitLabConfigPayload(product.id, configs, form),
      );
      if (!isCurrent()) return false;
      await assertAccepted(response);
      forgetToken();
      unconnectedProductIds.current.delete(product.id);
      await load(product.id, {
        force: true,
        preferredConfig: {
          id: form.id ?? undefined,
          baseUrl: form.baseUrl.trim(),
          projectId: form.projectId.trim(),
        },
      });
      if (!isCurrent()) return false;
      addNotification(copy.gitlabSaveSuccess, 'success');
      return isCurrent();
    } catch (error) {
      if (isCurrent()) {
        forgetToken();
        addNotification(getApiErrorMessage(error, { locale, operation: 'product.manage' }), 'error');
      }
      return false;
    } finally {
      mutationLock.current = false;
      if (pageAlive.current) setSaving(false);
    }
  };

  const confirmDisconnect = (config: GitLabIntegrationConfig) => {
    const dialog = dialogCopy(locale);
    return appDialog.confirm({
      title: dialog.disconnectTitle,
      objectName: config.projectName ?? undefined,
      description: dialog.disconnectDescription,
      confirmText: dialog.disconnect,
      cancelText: dialog.cancel,
      variant: 'danger',
    });
  };

  const disconnect = (config: GitLabIntegrationConfig): Promise<boolean> =>
    appDialog.guard(async () => {
      if (!product || !canManage || config.productId !== product.id || mutationLock.current) return false;
      if (!(await confirmDisconnect(config))) return false;
      const isCurrent = captureOperation();
      mutationLock.current = true;
      setDeleting(true);
      try {
        // The DELETE endpoint removes only the selected config, preserving other repositories.
        const response = await deleteProductGitLabConfigResponse(product.id, Number(config.id));
        if (!isCurrent()) return false;
        await assertAccepted(response);
        await load(product.id, { force: true });
        if (!isCurrent()) return false;
        addNotification(copy.gitlabRemoveSuccess, 'success');
        return isCurrent();
      } catch (error) {
        if (isCurrent()) {
          addNotification(getApiErrorMessage(error, { locale, operation: 'product.manage' }), 'error');
        }
        return false;
      } finally {
        mutationLock.current = false;
        if (pageAlive.current) setDeleting(false);
      }
    }, false);

  return {
    configs,
    selectedKey,
    selectedConfig,
    form,
    setForm,
    loading,
    saving,
    deleting,
    failure,
    load,
    cancelLoad,
    reset,
    clearDraft,
    select,
    startNew,
    save,
    disconnect,
  };
}
