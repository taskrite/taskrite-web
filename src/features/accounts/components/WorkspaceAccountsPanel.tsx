import React from 'react';
import { translate } from '@/i18n';
import { useProduct, workspaceAccountsUrl } from '@/context/ProductContext';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { authFetch } from '@/lib/api/apiClient';
import { isSaaSDeployment } from '@/config/deployment';
import { CreateWorkspaceDialog, WORKSPACE_NAME_MIN_LENGTH } from './CreateWorkspaceDialog';

type WorkspaceAccountsPanelProps = {
  createOpen?: boolean;
  onCreateOpenChange?: (open: boolean) => void;
  hideCreateAction?: boolean;
  hideSwitcher?: boolean;
};

export default function WorkspaceAccountsPanel({
  createOpen,
  onCreateOpenChange,
  hideCreateAction = false,
  hideSwitcher = false,
}: WorkspaceAccountsPanelProps) {
  const {
    accounts = [],
    products = [],
    currentAccountId,
    currentAccountName,
    setCurrentAccount,
    canCreateCompany,
    canCreateAccountProduct,
    accountsLoading,
    accountsError,
    loadError,
    refreshAccounts,
    isLoading: productsLoading,
  } = useProduct();
  const { locale } = useI18n();
  const { theme } = useTheme();
  const [localOpen, setLocalOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const open = createOpen ?? localOpen;
  const setOpen = onCreateOpenChange ?? setLocalOpen;
  const isNameValid = name.trim().length >= WORKSPACE_NAME_MIN_LENGTH;
  const selectedAccount = accounts.find(account => account.id === currentAccountId);
  const accessibleProductCount = (accountId: number) =>
    products.filter(product => product.accountId === accountId).length;
  const productCountLabel = (count: number | null) => {
    if (count == null) {
      return translate(
        locale,
        productsLoading
          ? 'ui.workspaceAccountsPanel.loadingProductCount'
          : 'ui.workspaceAccountsPanel.productCountUnavailable',
      );
    }
    if (locale === 'tr') return `${count} erişilebilir ürün`;
    return `${count} ${count === 1 ? 'accessible product' : 'accessible products'}`;
  };
  const accountRoleLabel = (role?: string) => {
    const normalized = role?.trim().toLowerCase();
    if (normalized === 'owner') return translate(locale, 'ui.workspaceAccountsPanel.owner');
    if (normalized === 'admin') return translate(locale, 'ui.workspaceAccountsPanel.admin');
    if (normalized === 'member') return translate(locale, 'ui.workspaceAccountsPanel.member');
    return role || '';
  };
  const close = React.useCallback(() => {
    if (!busy) setOpen(false);
  }, [busy, setOpen]);
  const [created, setCreated] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (created && accounts.some(a => a.id === created)) {
      setCurrentAccount(created);
      setCreated(null);
    }
  }, [accounts, created, setCurrentAccount]);
  if (!isSaaSDeployment) return null;
  if (hideSwitcher && !open) return null;
  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !canCreateCompany || accountsLoading || accountsError || !isNameValid) return;
    setBusy(true);
    setError('');
    try {
      const response = await authFetch(workspaceAccountsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!response.ok) throw new Error(translate(locale, 'ui.workspaceAccountsPanel.couldNotCreateWorkspace'));
      const company = await response.json();
      setCreated(company.id);
      await refreshAccounts();
      setOpen(false);
      setName('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      aria-label={translate(locale, 'ui.workspaceAccountsPanel.workspaces')}
      className={`${hideSwitcher ? '' : 'pm-company-context mb-3 text-sm'} ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}
    >
      {!hideSwitcher && (
        <>
          <div className="workspace-account-summary">
            <div className="min-w-0">
              <span className="workspace-account-eyebrow">
                {translate(locale, 'ui.workspaceAccountsPanel.selectedWorkspace')}
              </span>
              <h2 title={currentAccountName || undefined}>
                {currentAccountName ||
                  selectedAccount?.name ||
                  translate(locale, 'ui.workspaceAccountsPanel.chooseWorkspace')}
              </h2>
            </div>
            <div className="workspace-account-facts">
              {selectedAccount?.role && (
                <span className="workspace-account-role">{accountRoleLabel(selectedAccount.role)}</span>
              )}
              {currentAccountId != null && !accountsLoading && !accountsError && !productsLoading && !loadError ? (
                <span className="workspace-account-count">
                  {productCountLabel(accessibleProductCount(currentAccountId))}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-w-0 items-center gap-2 text-xs font-medium">
              <span>{translate(locale, 'ui.workspaceAccountsPanel.workspace')}</span>
              <select
                aria-label={translate(locale, 'ui.workspaceAccountsPanel.selectedWorkspace')}
                value={currentAccountId ?? ''}
                disabled={accountsLoading || busy}
                onChange={e => setCurrentAccount(Number(e.target.value))}
                className="workspace-account-select h-9 min-w-0 max-w-[min(22rem,70vw)] rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="" disabled>
                  {translate(locale, 'ui.workspaceAccountsPanel.chooseWorkspace')}
                </option>
                {accounts.map(a => {
                  const count = productsLoading || loadError ? null : accessibleProductCount(a.id);
                  return (
                    <option key={a.id} value={a.id}>
                      {a.name} · {accountRoleLabel(a.role)} · {productCountLabel(count)}
                    </option>
                  );
                })}
              </select>
            </label>
            {canCreateCompany && !hideCreateAction && (
              <button
                type="button"
                className="pm-button pm-button-primary"
                onClick={() => {
                  setError('');
                  setOpen(true);
                }}
              >
                {translate(locale, 'ui.workspaceAccountsPanel.newWorkspace')}
              </button>
            )}
            <button
              type="button"
              className="rounded-lg px-2 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-200/60 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800"
              disabled={accountsLoading || busy}
              onClick={() => void refreshAccounts()}
            >
              {translate(locale, 'ui.workspaceAccountsPanel.refresh')}
            </button>
          </div>
          {accountsLoading ? (
            <p role="status" className="mt-2 text-xs">
              {translate(locale, 'ui.workspaceAccountsPanel.loadingWorkspaces')}
            </p>
          ) : accountsError ? (
            <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
              {translate(locale, 'ui.workspaceAccountsPanel.workspacesCouldNotLoaded')}
            </p>
          ) : !canCreateAccountProduct && currentAccountId ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {translate(locale, 'ui.workspaceAccountsPanel.onlyCompanyOwnersAdmins')}
            </p>
          ) : null}
        </>
      )}
      <CreateWorkspaceDialog
        open={open && canCreateCompany}
        name={name}
        error={error}
        busy={busy}
        canSubmit={!busy && !accountsLoading && !accountsError && isNameValid}
        onNameChange={value => {
          setName(value);
          setError('');
        }}
        onClose={close}
        onSubmit={create}
      />
    </section>
  );
}
