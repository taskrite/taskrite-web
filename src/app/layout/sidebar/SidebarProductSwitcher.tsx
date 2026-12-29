import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import AuthenticatedImage from '@/components/ui/AuthenticatedImage';
import WorkspaceProductPicker from '@/features/accounts/components/WorkspaceProductPicker';
import WorkspaceAccountsPanel from '@/features/accounts/components/WorkspaceAccountsPanel';
import { isSaaSDeployment } from '@/config/deployment';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useProduct } from '@/context/ProductContext';
import { useI18n } from '@/context/LanguageContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';

type SidebarProductSwitcherProps = {
  mode: 'desktop' | 'mobile-overlay';
  compact: boolean;
  /** Controlled so the drawer can close it first on Escape and pause rail tooltips while it is open. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  buttonRef: React.MutableRefObject<HTMLButtonElement | null>;
  /** Where the picker panel is portaled: inside the drawer on phones so its focus trap includes it. */
  portalTarget?: () => HTMLElement | null;
  onNavigate?: () => void;
};

function ProjectAvatar({ name, imageUrl }: { name: string; imageUrl?: string | null }) {
  const { theme } = useTheme();
  const initial = (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md text-sm font-bold ${theme === 'dark' ? 'bg-blue-500/16 text-blue-200 ring-1 ring-blue-400/20' : 'bg-blue-50 text-blue-700 ring-1 ring-blue-100'}`}
    >
      {String(name || 'T')
        .trim()
        .charAt(0)
        .toUpperCase()}
    </span>
  );
  if (!imageUrl) return initial;
  return (
    <AuthenticatedImage
      src={imageUrl}
      fallback={initial}
      alt={name}
      className="h-8 w-8 shrink-0 object-contain opacity-100 mix-blend-normal filter-none"
    />
  );
}

/** The workspace/product card at the top of the rail and the picker it opens. */
export function SidebarProductSwitcher({
  mode,
  compact,
  open,
  onOpenChange,
  buttonRef,
  portalTarget,
  onNavigate,
}: SidebarProductSwitcherProps) {
  const descriptionId = `${React.useId()}-${mode === 'mobile-overlay' ? 'drawer' : 'rail'}`;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { locale, t } = useI18n();
  const { products, currentAccountName, currentProduct, currentProductRecord, currentProductId, setCurrentProduct } =
    useProduct();
  const { authorizationStatus, departmentName, isRestrictedSupportUser, canManageMembers } = useWorkspaceExperience();
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = React.useState({ top: 64, left: 64 });
  const [workspaceCreateOpen, setWorkspaceCreateOpen] = React.useState(false);

  React.useLayoutEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !panelRef.current?.contains(target)) onOpenChange(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onOpenChange(false);
        buttonRef.current?.focus();
      }
    };
    const updatePosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = panelRef.current?.offsetWidth ?? 336;
      setPosition({
        top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 280)),
        left: compact
          ? Math.min(rect.right + 8, window.innerWidth - width - 8)
          : Math.min(rect.left, window.innerWidth - width - 8),
      });
    };
    updatePosition();
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', updatePosition);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, compact, buttonRef, onOpenChange]);

  const close = () => {
    onOpenChange(false);
    buttonRef.current?.focus();
  };
  const selected = products.find(product => product.id === currentProductId);
  const activeName = selected?.name || currentAccountName || currentProduct || 'TaskRite';
  const activeImageUrl = selected?.productImageUrl || currentProductRecord?.productImageUrl || null;
  const switchLabel = t('enterpriseUi.switchProduct');
  const workspaceLabel = locale === 'tr' ? 'Çalışma alanı' : 'Workspace';
  const productLabel = locale === 'tr' ? 'Ürün' : 'Product';
  const productName = currentProduct || (locale === 'tr' ? 'Ürün seçin' : 'Choose a product');
  const canManageProducts =
    (authorizationStatus === 'authorized' || isSaaSDeployment) &&
    (isSaaSDeployment || (!isRestrictedSupportUser && (canManageMembers || user?.role === 'admin')));

  return (
    <div className="relative">
      <button
        type="button"
        onClick={event => {
          buttonRef.current = event.currentTarget;
          onOpenChange(!open);
        }}
        title={[currentAccountName, productName].filter(Boolean).join(' · ')}
        className={`sidebar-workspace-switcher group flex w-full items-center gap-2 px-2 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${compact ? 'justify-center' : ''} ${
          theme === 'dark'
            ? 'bg-transparent text-slate-100 hover:bg-slate-900'
            : 'bg-transparent text-slate-900 hover:bg-slate-50'
        }`}
        aria-expanded={open}
        aria-label={switchLabel}
        aria-describedby={descriptionId}
        aria-haspopup="dialog"
      >
        <span id={descriptionId} className="sr-only">
          {isSaaSDeployment
            ? [currentAccountName && `${workspaceLabel}: ${currentAccountName}`, `${productLabel}: ${productName}`]
                .filter(Boolean)
                .join('. ')
            : currentProduct}
        </span>
        <ProjectAvatar name={activeName} imageUrl={activeImageUrl} />
        {!compact &&
          (isSaaSDeployment ? (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs">
                {currentAccountName
                  ? `${workspaceLabel}: ${currentAccountName}`
                  : locale === 'tr'
                    ? 'Çalışma alanı seçin'
                    : 'Choose a workspace'}
              </span>
              <span className="block truncate text-sm font-semibold">
                {currentProductId ? `${productLabel}: ${productName}` : productName}
              </span>
            </span>
          ) : (
            <span className="min-w-0 flex-1">
              <span
                className={`flex items-center gap-1.5 truncate text-sm font-semibold ${theme === 'dark' ? 'text-slate-100' : 'text-slate-900'}`}
              >
                <span className="truncate">{activeName}</span>
                {currentProductId && (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                )}
              </span>
              <span className="block truncate text-[11px] font-medium text-slate-500">
                {currentAccountName
                  ? currentProductId
                    ? currentAccountName
                    : locale === 'tr'
                      ? 'Ürün seçin'
                      : 'Choose a product'
                  : departmentName
                    ? `${locale === 'tr' ? 'Departman' : 'Department'}: ${departmentName}`
                    : locale === 'tr'
                      ? 'Aktif proje'
                      : 'Active project'}
              </span>
            </span>
          ))}
        {!compact && (
          <svg
            className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${theme === 'dark' ? 'text-slate-500 group-hover:text-slate-300' : 'text-slate-500 group-hover:text-slate-700'}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={switchLabel}
            className="nav-popover workspace-picker-panel fixed z-[120]"
            style={{
              top: position.top,
              left: Math.max(8, position.left),
              maxHeight: `calc(100dvh - ${position.top + 8}px)`,
            }}
          >
            <WorkspaceProductPicker
              onSelect={(id, accountId) => {
                setCurrentProduct(id, accountId);
                close();
              }}
              onClose={close}
              onCreateWorkspace={() => {
                onOpenChange(false);
                setWorkspaceCreateOpen(true);
              }}
            />
            {canManageProducts && (
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  navigate('/crm/products');
                  onNavigate?.();
                }}
                className={`nav-popover-item border-t font-semibold ${
                  theme === 'dark'
                    ? 'border-slate-800 text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2 4 6v12l8 4 8-4V6z" />
                  <path d="m4 6 8 4 8-4" />
                </svg>
                {locale === 'tr' ? 'Ürünleri yönet' : 'Manage products'}
              </button>
            )}
          </div>,
          portalTarget?.() || document.body,
        )}
      {isSaaSDeployment && (
        <WorkspaceAccountsPanel
          createOpen={workspaceCreateOpen}
          onCreateOpenChange={setWorkspaceCreateOpen}
          hideCreateAction
          hideSwitcher
        />
      )}
    </div>
  );
}
