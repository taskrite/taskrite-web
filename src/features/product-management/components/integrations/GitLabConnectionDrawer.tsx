import type React from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { GitLabConnectionForm } from '../../hooks/useGitLabConnectionForm';
import type { GitLabFormState } from '../../types';
import type { IntegrationHubCopy } from '../../utils/integrationCopy';
import { ProductDrawerPanel } from '../ProductDrawerPanel';
import { GitLabLogo } from './GitLabLogo';

type TextFieldName = 'baseUrl' | 'projectName' | 'projectId' | 'personalAccessToken' | 'defaultBranch';

function ConnectionField({
  id,
  name,
  label,
  placeholder,
  value,
  required = false,
  error,
  hint,
  inputClassName,
  onChange,
}: {
  id: string;
  name: TextFieldName;
  label: string;
  placeholder: string;
  value: string;
  required?: boolean;
  error?: string;
  hint?: { id: string; text: string };
  inputClassName: string;
  onChange: (value: string) => void;
}) {
  const secret = name === 'personalAccessToken';
  return (
    <div className="ih-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        value={value}
        onChange={event => onChange(event.target.value)}
        autoComplete={secret ? 'new-password' : 'off'}
        spellCheck={false}
        type={secret ? 'password' : 'text'}
        placeholder={placeholder}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint?.id}
        className={inputClassName}
      />
      {error && (
        <p className="ih-error" id={`${id}-error`}>
          {error}
        </p>
      )}
      {hint && (
        <p className="ih-field-hint" id={hint.id}>
          {hint.text}
        </p>
      )}
    </div>
  );
}

/** Drawer with the form that adds or edits one GitLab connection. */
export function GitLabConnectionDrawer({
  connection,
  form,
  editing,
  hasToken,
  busy,
  saving,
  submitDisabled,
  theme,
  copy,
  onFormChange,
}: {
  connection: GitLabConnectionForm;
  form: GitLabFormState;
  /** An existing connection is edited, not a new one added. */
  editing: boolean;
  /** The server already keeps a token for this connection. */
  hasToken: boolean;
  busy: boolean;
  saving: boolean;
  submitDisabled: boolean;
  theme: 'light' | 'dark';
  copy: IntegrationHubCopy;
  onFormChange: React.Dispatch<React.SetStateAction<GitLabFormState>>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { formId, errors } = connection;
  const submitLabel = editing ? copy.save : copy.connect;

  const fieldProps = (name: TextFieldName) => {
    const error = errors[name];
    return {
      id: `${formId}-${name}`,
      name,
      value: form[name],
      error: error && copy[error],
      inputClassName: workspace.input,
      onChange: (value: string) => {
        onFormChange(previous => ({ ...previous, [name]: value }));
        connection.clearSaveError();
      },
    };
  };

  return (
    <ProductDrawerPanel
      theme={theme}
      open
      wide
      title={copy.configuration}
      subtitle={copy.configHint}
      onClose={connection.close}
      closeLabel={copy.close}
      header={
        <div className="ih-drawer-heading">
          <GitLabLogo />
          <div>
            <strong>{copy.configuration}</strong>
            <p>{copy.configHint}</p>
          </div>
        </div>
      }
      footer={
        <div className="ih-drawer-footer">
          <button
            type="button"
            className={`rounded-md border px-4 py-2 text-sm ${workspace.buttonSecondary}`}
            disabled={busy}
            onClick={connection.close}
          >
            {copy.cancel}
          </button>
          <button
            type="submit"
            form={formId}
            disabled={submitDisabled}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? copy.saving : submitLabel}
          </button>
        </div>
      }
    >
      <div className="integration-hub ih-drawer" data-theme={theme}>
        <form id={formId} onSubmit={connection.submit} noValidate>
          <fieldset disabled={busy}>
            <ConnectionField
              {...fieldProps('baseUrl')}
              label={copy.baseUrl}
              placeholder="https://gitlab.company.local"
              required
            />
            <ConnectionField
              {...fieldProps('projectName')}
              label={copy.projectName}
              placeholder={copy.projectNameExample}
              required
            />
            <ConnectionField {...fieldProps('projectId')} label={copy.projectId} placeholder="team/project" required />
            <ConnectionField
              {...fieldProps('personalAccessToken')}
              label={copy.token}
              placeholder={hasToken ? copy.tokenPlaceholder : 'glpat-…'}
              required={!hasToken}
              hint={{ id: `${formId}-token-hint`, text: hasToken ? copy.tokenKeep : copy.tokenNew }}
            />
            <ConnectionField {...fieldProps('defaultBranch')} label={copy.branch} placeholder="main" />
            <label className="ih-active">
              <span>{copy.enabled}</span>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={event => onFormChange(previous => ({ ...previous, isActive: event.target.checked }))}
              />
            </label>
            <p className="ih-field-hint">{copy.enabledHint}</p>
          </fieldset>
          {connection.saveError && (
            <p role="alert" className="ih-error ih-save-error">
              {copy.error}
            </p>
          )}
        </form>
      </div>
    </ProductDrawerPanel>
  );
}
