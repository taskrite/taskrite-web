import { saveDashboardWidgetPreferences } from '@/features/dashboard';
import type { DashboardLayoutState } from './useDashboardLayout';
import type { DashboardScope } from './useDashboardScope';

type UseSaveDashboardLayoutOptions = {
  layout: DashboardLayoutState;
  scope: DashboardScope;
  departmentCode: string;
  /** Other tabs listen to this key to learn about a saved layout. */
  storageKey: string;
  onAccessDenied: () => void;
};

/** Stores the draft of customize mode. An answer for a scope that is no longer shown is ignored. */
export function useSaveDashboardLayout({
  layout,
  scope: { productId, departmentId, scope, isCurrentScope },
  departmentCode,
  storageKey,
  onAccessDenied,
}: UseSaveDashboardLayoutOptions) {
  return async function saveLayout() {
    if (!productId || !layout.hasUnsavedChanges || layout.saving) return;
    const { draft } = layout;
    try {
      layout.setSaving(true);
      layout.setSaveStatus(null);
      const saved = await saveDashboardWidgetPreferences(
        productId,
        departmentCode,
        draft.preferences,
        draft.version,
        departmentId,
        draft.rowHeight,
      );
      if (!isCurrentScope(scope)) return;
      layout.replace({
        preferences: saved.preferences,
        version: saved.version,
        rowHeight: saved.rowHeight ?? draft.rowHeight,
        inherited: false,
      });
      layout.setSaveStatus('saved');
      layout.setEditing(false);
      announceSavedLayout(storageKey, saved.version);
    } catch (error) {
      if (!isCurrentScope(scope)) return;
      const status = (error as { status?: number } | undefined)?.status;
      layout.setSaveStatus('error');
      if (status === 409) layout.reportConflict();
      if (status === 401 || status === 403) onAccessDenied();
    } finally {
      if (isCurrentScope(scope)) layout.setSaving(false);
    }
  };
}

function announceSavedLayout(storageKey: string, version: number) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ version, at: Date.now() }));
  } catch {
    /* Storage may be disabled; server version checks still apply. */
  }
}
