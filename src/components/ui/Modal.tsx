import React from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
  closeLabel?: string;
}

const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  children,
  className,
  ariaLabel = 'Dialog',
  closeLabel = 'Close',
}) => {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  useDialogFocus(open, dialogRef, onClose);
  if (!open) return null;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        className={`relative max-h-full max-w-full overflow-auto rounded-xl border border-slate-200 bg-white p-0 dark:border-slate-700 dark:bg-slate-800 ${className || ''}`}
        style={{ width: 'max-content', minWidth: 'min(320px, 100vw)' }}
      >
        {children}
        <button
          type="button"
          className="absolute right-2 top-2 rounded-lg px-2 py-1 text-xl font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none dark:hover:bg-slate-700 dark:hover:text-white"
          onClick={onClose}
          aria-label={closeLabel}
        >
          ×
        </button>
      </div>
    </div>
  );
};

export default Modal;
