import React from 'react';
import { useAppDialog } from '@/context/AppDialogContext';
import { createEmptyGitLabForm, mapGitLabConfigToForm } from '../api/productManagementAdapters';
import type { GitLabFormState, GitLabIntegrationConfig } from '../types';
import { gitLabFormErrors } from '../utils/gitLabConfiguration';

type Options = {
  productId: number;
  configs: GitLabIntegrationConfig[];
  selectedConfig: GitLabIntegrationConfig | null;
  form: GitLabFormState;
  /** The user may not manage connections (any more). */
  blocked: boolean;
  /** A save or a disconnect is running. */
  busy: boolean;
  loading: boolean;
  failed: boolean;
  discardQuestion: string;
  onSelect: (config: GitLabIntegrationConfig) => void;
  onNew: () => void;
  onClearDraft: () => void;
  onSave: () => Promise<boolean>;
};

/** Opening, validating, saving and closing the drawer that adds or edits one GitLab connection. */
export function useGitLabConnectionForm({
  productId,
  configs,
  selectedConfig,
  form,
  blocked,
  busy,
  loading,
  failed,
  discardQuestion,
  onSelect,
  onNew,
  onClearDraft,
  onSave,
}: Options) {
  const appDialog = useAppDialog(() => productId);
  const formId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [errors, setErrors] = React.useState<ReturnType<typeof gitLabFormErrors>>({});
  const [saveError, setSaveError] = React.useState(false);
  /** The draft as it was opened, to notice unsaved changes. */
  const baseline = React.useRef('');
  const unavailable = busy || loading || failed || blocked;

  React.useEffect(() => () => onClearDraft(), [onClearDraft]);

  const connectionRemoved =
    open &&
    form.id != null &&
    !loading &&
    !failed &&
    !configs.some(config => config.id === form.id && config.productId === productId);

  // Fail closed: a revoked scope removes the portal immediately, including any credential draft.
  React.useEffect(() => {
    if (blocked && open) {
      setOpen(false);
      onClearDraft();
    }
  }, [blocked, open, onClearDraft]);

  React.useEffect(() => {
    if (connectionRemoved) {
      setOpen(false);
      onClearDraft();
    }
  }, [connectionRemoved, onClearDraft]);

  React.useEffect(() => {
    const firstInvalidField = Object.keys(errors)[0];
    if (open && firstInvalidField) document.getElementById(`${formId}-${firstInvalidField}`)?.focus();
  }, [errors, open, formId]);

  React.useEffect(() => {
    if (!open) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (JSON.stringify(form) !== baseline.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [open, form]);

  const openForm = (config?: GitLabIntegrationConfig) => {
    if (unavailable) return;
    baseline.current = JSON.stringify(config ? mapGitLabConfigToForm(config) : createEmptyGitLabForm());
    if (config) onSelect(config);
    else onNew();
    setErrors({});
    setSaveError(false);
    setOpen(true);
  };

  return {
    formId,
    open: open && !blocked && !connectionRemoved,
    errors,
    saveError,
    clearSaveError: () => setSaveError(false),
    openNew: () => openForm(),
    openEdit: (config: GitLabIntegrationConfig) => openForm(config),
    close: () =>
      appDialog.guard(async () => {
        if (busy) return;
        const changed = JSON.stringify(form) !== baseline.current;
        if (changed && !(await appDialog.confirm({ description: discardQuestion, variant: 'danger' }))) return;
        setOpen(false);
        setErrors({});
        setSaveError(false);
        onClearDraft();
      }, undefined),
    submit: async (event: React.FormEvent) => {
      event.preventDefault();
      if (unavailable) return;
      const nextErrors = gitLabFormErrors(form, selectedConfig);
      setErrors(nextErrors);
      setSaveError(false);
      if (Object.keys(nextErrors).length) return;
      if (await onSave()) {
        setOpen(false);
        onClearDraft();
      } else setSaveError(true);
    },
  };
}

export type GitLabConnectionForm = ReturnType<typeof useGitLabConnectionForm>;
