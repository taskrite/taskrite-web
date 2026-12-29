import React from 'react';
import { createPortal } from 'react-dom';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { acquireInert } from '@/lib/browser/inertLease';

export function ProductDrawerPanel({
  theme,
  open,
  title,
  subtitle,
  onClose,
  children,
  wide = false,
  closeLabel = 'Close panel',
  header,
  footer,
}: {
  theme: 'light' | 'dark';
  open: boolean;
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  closeLabel?: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  const dialogRef = React.useRef<HTMLElement>(null);
  const overlayRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();

  // The portal keeps the dialog outside the application subtree made inert below.
  const isolateBackground = React.useCallback(() => {
    if (!overlayRef.current) return;
    const background = Array.from(document.body.children).filter(
      element =>
        element !== overlayRef.current &&
        !element.hasAttribute('data-taskrite-auth-shield') &&
        element instanceof HTMLElement,
    );
    const release = background.map(element => acquireInert(element as HTMLElement));
    return () => release.forEach(unlock => unlock());
  }, []);
  useDialogFocus(open, dialogRef, onClose, isolateBackground);

  return createPortal(
    <div
      role="presentation"
      ref={overlayRef}
      inert={!open}
      aria-hidden={!open}
      style={{
        visibility: open ? 'visible' : 'hidden',
        transition: `opacity 200ms, visibility 0s ${open ? '0s' : '200ms'}`,
      }}
      className={`fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-sm transition-opacity duration-200 ${open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
      onClick={
        open
          ? event => {
              if (event.target === event.currentTarget) onClose();
              else event.stopPropagation();
            }
          : undefined
      }
    >
      <aside
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal={open ? true : undefined}
        aria-labelledby={titleId}
        className={`flex h-full w-full ${wide ? 'sm:max-w-[600px]' : 'max-w-[460px]'} flex-col border-l transition-transform duration-200 ${workspace.drawer} ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className={`flex items-center justify-between border-b px-4 py-3 ${workspace.border}`}>
          {header ? (
            <div className="min-w-0" id={titleId}>
              {header}
            </div>
          ) : (
            <div className="min-w-0">
              <p
                id={titleId}
                className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}
              >
                {title}
              </p>
              <p className={`mt-0.5 truncate text-[12px] ${workspace.textSecondary}`}>{subtitle}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg p-1.5 transition ${workspace.buttonGhost}`}
            aria-label={closeLabel}
          >
            {wide ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path d="m6 6 12 12M6 18 18 6" />
              </svg>
            ) : (
              'x'
            )}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && <div className={`border-t px-4 py-3 ${workspace.border}`}>{footer}</div>}
      </aside>
    </div>,
    document.body,
  );
}
