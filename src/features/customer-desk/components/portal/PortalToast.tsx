import React from 'react';
import clsx from 'clsx';
import type { PortalToastMessage } from '../../hooks/usePortalToast';

const TOAST_TONES: Record<PortalToastMessage['tone'], string> = {
  error: 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-950 dark:text-red-200',
  info: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-950 dark:text-blue-200',
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950 dark:text-emerald-200',
};

export function PortalToast({ toast }: { toast: PortalToastMessage | null }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
      {toast ? (
        <div
          className={clsx(
            'pointer-events-auto rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg',
            TOAST_TONES[toast.tone],
          )}
        >
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}
