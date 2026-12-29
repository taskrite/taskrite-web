import React from 'react';
import { translate } from '@/i18n';
import { useProduct, type ProductLoadError } from '@/context/ProductContext';
import { useI18n } from '@/context/LanguageContext';
import { isSaaSDeployment } from '@/config/deployment';
import AuthenticatedImage from '@/components/ui/AuthenticatedImage';
import type { ProductWorkspace } from '../utils/productAccount';
import { filterOptions, groupByAccount, productOptions, workspaceOption } from '../utils/pickerOptions';
import './workspacePicker.css';

const PAGE_SIZE = 30;
const NO_PRODUCTS: ProductWorkspace[] = [];

function errorMessageKey(error: ProductLoadError | null | undefined) {
  if (error === 'forbidden') return 'ui.workspaceProductPicker.couldNotLoadList';
  if (error === 'unauthorized') return 'ui.workspaceProductPicker.pleaseSignAgain';
  return 'ui.workspaceProductPicker.couldNotLoadList2';
}

function emptyMessageKey(searching: boolean, showWorkspaces: boolean) {
  if (searching) return 'ui.workspaceProductPicker.noMatches';
  return showWorkspaces
    ? 'ui.workspaceProductPicker.haveNoWorkspacesYet'
    : 'ui.workspaceProductPicker.haveNoProductsWorkspace';
}

export default function WorkspaceProductPicker({
  onSelect,
  onCreateWorkspace,
  onClose,
}: {
  onSelect: (productId: number, accountId: number | null) => void;
  onCreateWorkspace: () => void;
  onClose?: () => void;
}) {
  const {
    accounts = [],
    products,
    currentAccountId,
    currentProductId,
    setCurrentAccount,
    canCreateCompany,
    accountsLoading,
    accountsError,
    accountsLoadError,
    refreshAccounts,
    isLoading,
    loadError,
    refreshProducts,
  } = useProduct();
  const { locale } = useI18n();
  const tr = locale === 'tr';
  const [step, setStep] = React.useState<'workspaces' | 'products'>(isSaaSDeployment ? 'workspaces' : 'products');
  const [search, setSearch] = React.useState('');
  const [cursor, setCursor] = React.useState(0);
  const listId = React.useId();
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const account = accounts.find(item => item.id === currentAccountId);
  const showWorkspaces = step === 'workspaces' || (isSaaSDeployment && !account && !accountsLoading && !accountsError);
  const pending = showWorkspaces ? accountsLoading : isLoading || (isSaaSDeployment && accountsLoading);
  const error = showWorkspaces ? accountsLoadError : accountsLoadError || loadError;
  const failed = showWorkspaces ? accountsError : !!error || (isSaaSDeployment && accountsError);
  const productsByAccount = React.useMemo(() => groupByAccount(products), [products]);
  const choices = isSaaSDeployment ? (productsByAccount.get(currentAccountId) ?? NO_PRODUCTS) : products;
  const options = React.useMemo(() => {
    if (!showWorkspaces) return productOptions(choices, account?.name, locale);
    const unit = translate(locale, 'ui.workspaceProductPicker.products');
    return accounts.map(item => workspaceOption(item, `${productsByAccount.get(item.id)?.length ?? 0} ${unit}`));
  }, [showWorkspaces, accounts, account?.name, choices, productsByAccount, locale]);
  const matches = React.useMemo(() => filterOptions(options, search, locale), [options, search, locale]);
  const results = pending || failed ? [] : matches;
  const index = Math.min(cursor, Math.max(0, results.length - 1));
  const page = Math.floor(index / PAGE_SIZE);
  const start = page * PAGE_SIZE;
  const pageCount = Math.ceil(results.length / PAGE_SIZE);
  const activeId = results.length ? `${listId}-${results[index].id}` : undefined;
  const title = translate(
    locale,
    showWorkspaces ? 'ui.workspaceProductPicker.chooseWorkspace' : 'ui.workspaceProductPicker.chooseProduct',
  );

  function changeStep(next: typeof step) {
    setStep(next);
    setSearch('');
    setCursor(0);
  }

  function select(id: number) {
    if (showWorkspaces) {
      if (id !== currentAccountId) setCurrentAccount(id, { selectProduct: false });
      changeStep('products');
    } else {
      const product = choices.find(item => item.id === id);
      if (product) onSelect(product.id, product.accountId);
    }
  }

  React.useEffect(() => {
    if (!activeId) return;
    const body = bodyRef.current;
    const option = document.getElementById(activeId);
    if (!body || !option) return;
    const viewport = body.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    if (row.top < viewport.top) body.scrollTop += row.top - viewport.top;
    if (row.bottom > viewport.bottom) body.scrollTop += row.bottom - viewport.bottom;
  }, [activeId]);

  return (
    <>
      <div className="workspace-picker-header">
        <div className="workspace-picker-heading">
          <h2 className="text-sm font-semibold">{title}</h2>
          {onClose && (
            <button
              type="button"
              aria-label={translate(locale, 'ui.workspaceProductPicker.closePicker')}
              onClick={onClose}
            >
              ×
            </button>
          )}
        </div>
        {!showWorkspaces && isSaaSDeployment && (
          <button
            type="button"
            onClick={() => changeStep('workspaces')}
            className="workspace-picker-back"
            title={account?.name}
          >
            <span aria-hidden="true">←</span>
            <span>
              {translate(locale, 'ui.workspaceProductPicker.changeWorkspace')}
              <strong>{account?.name}</strong>
            </span>
          </button>
        )}
        <input
          key={String(showWorkspaces)}
          autoFocus
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={true}
          aria-controls={listId}
          aria-activedescendant={activeId}
          value={search}
          aria-label={
            showWorkspaces
              ? translate(locale, 'ui.workspaceProductPicker.searchWorkspaces')
              : translate(locale, 'ui.workspaceProductPicker.searchProducts')
          }
          placeholder={translate(locale, 'ui.workspaceProductPicker.search')}
          onChange={event => {
            setSearch(event.target.value);
            setCursor(0);
          }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || !results.length) return;
            if (event.key === 'Enter') {
              event.preventDefault();
              select(results[index].id);
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setCursor(Math.max(0, Math.min(results.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))));
            }
          }}
        />
        {!pending && !failed && (
          <p role="status" className="workspace-picker-count">
            {results.length} {tr ? 'sonuç' : results.length === 1 ? 'result' : 'results'}
          </p>
        )}
      </div>
      <div ref={bodyRef} className="workspace-picker-body">
        {pending ? (
          <p role="status" className="workspace-picker-message">
            {translate(locale, 'ui.workspaceProductPicker.loading')}
          </p>
        ) : failed ? (
          <div role="alert" className="workspace-picker-message">
            <p>{translate(locale, errorMessageKey(error))}</p>
            <button
              type="button"
              onClick={() => void (showWorkspaces || accountsError ? refreshAccounts() : refreshProducts())}
            >
              {translate(locale, 'ui.workspaceProductPicker.retry')}
            </button>
          </div>
        ) : (
          !results.length && (
            <p className="workspace-picker-message">
              {translate(locale, emptyMessageKey(search.trim() !== '', showWorkspaces))}
            </p>
          )
        )}
        <div id={listId} role="listbox" aria-label={title} aria-busy={pending}>
          {results.slice(start, start + PAGE_SIZE).map((option, offset) => {
            const selected = option.id === (showWorkspaces ? currentAccountId : currentProductId);
            const initials = (
              <span className="workspace-picker-avatar" aria-hidden="true">
                {Array.from(option.name.trim())[0]?.toLocaleUpperCase(locale)}
              </span>
            );
            return (
              <button
                key={option.id}
                id={`${listId}-${option.id}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={selected}
                aria-label={
                  showWorkspaces && !isLoading && !loadError ? `${option.label}, ${option.context}` : option.label
                }
                aria-describedby={option.description ? `${listId}-description-${option.id}` : undefined}
                aria-posinset={start + offset + 1}
                aria-setsize={results.length}
                title={option.label}
                data-active={start + offset === index}
                className="nav-popover-item workspace-picker-option"
                onMouseDown={event => event.preventDefault()}
                onClick={() => select(option.id)}
              >
                {option.image ? (
                  <AuthenticatedImage
                    src={option.image}
                    alt=""
                    fallback={initials}
                    className="workspace-picker-avatar object-contain"
                  />
                ) : (
                  initials
                )}
                <span className="workspace-picker-option-copy">
                  <strong>{option.name}</strong>
                  {(!showWorkspaces || (!isLoading && !loadError)) && option.context && <span>{option.context}</span>}
                  {option.description && <span id={`${listId}-description-${option.id}`}>{option.description}</span>}
                </span>
                {selected && (
                  <span aria-hidden="true" className="workspace-picker-check">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {pageCount > 1 && (
        <div className="workspace-picker-pages">
          <button
            type="button"
            aria-label={translate(locale, 'ui.workspaceProductPicker.previousResults')}
            aria-disabled={page === 0}
            onClick={() => page > 0 && setCursor(start - PAGE_SIZE)}
          >
            ←
          </button>
          <span>
            {page + 1} / {pageCount}
          </span>
          <button
            type="button"
            aria-label={translate(locale, 'ui.workspaceProductPicker.nextResults')}
            aria-disabled={page + 1 >= pageCount}
            onClick={() => page + 1 < pageCount && setCursor(start + PAGE_SIZE)}
          >
            →
          </button>
        </div>
      )}
      {showWorkspaces && canCreateCompany && !pending && !failed && (
        <button type="button" className="nav-popover-item workspace-picker-action" onClick={onCreateWorkspace}>
          <span aria-hidden="true">＋</span>
          {translate(locale, 'ui.workspaceProductPicker.newWorkspace')}
        </button>
      )}
    </>
  );
}
