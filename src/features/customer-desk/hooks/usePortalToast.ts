import React from 'react';

export interface PortalToastMessage {
  tone: 'success' | 'error' | 'info';
  text: string;
}

const TOAST_VISIBLE_MS = 4000;

export function usePortalToast() {
  const [toast, setToast] = React.useState<PortalToastMessage | null>(null);
  const showToast = React.useCallback((tone: PortalToastMessage['tone'], text: string) => setToast({ tone, text }), []);
  React.useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), TOAST_VISIBLE_MS);
    return () => window.clearTimeout(id);
  }, [toast]);
  return { toast, showToast };
}
