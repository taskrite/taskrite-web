import React from 'react';
import type { DashboardWidgetPreference } from '../types';

export type RowHeight = 48 | 64;

export type LayoutSnapshot = {
  preferences: DashboardWidgetPreference[];
  /** Concurrency token of the server; an explicit 0 means that nothing was stored yet. */
  version: number;
  rowHeight: RowHeight;
};

/** `inherited`: the layout comes from the department or product, not from the user. */
export type StoredLayout = LayoutSnapshot & { inherited: boolean };

const CHANGED_ELSEWHERE = {
  tr: 'Düzen başka bir sekmede değişti. Taslağı iptal edip yeniledikten sonra yeniden düzenleyin.',
  en: 'The layout changed in another tab. Cancel your draft and refresh before editing again.',
};

function comparable(preferences: DashboardWidgetPreference[]) {
  return JSON.stringify(
    preferences
      .map(({ widgetKey, isVisible, position, x, y, w, h }) => ({
        widgetKey,
        isVisible: Boolean(isVisible),
        position: position ?? 0,
        x: x ?? 0,
        y: y ?? 0,
        w: w ?? 0,
        h: h ?? 0,
      }))
      .sort((left, right) => left.widgetKey.localeCompare(right.widgetKey)),
  );
}

function isSameLayout(left: LayoutSnapshot, right: LayoutSnapshot) {
  return (
    left.version === right.version &&
    left.rowHeight === right.rowHeight &&
    comparable(left.preferences) === comparable(right.preferences)
  );
}

/** The stored layout, the draft of customize mode and the state of saving it. */
export function useDashboardLayout(locale: 'tr' | 'en') {
  const [stored, setStored] = React.useState<StoredLayout>({
    preferences: [],
    version: 1,
    rowHeight: 64,
    inherited: false,
  });
  const [draft, setDraft] = React.useState<LayoutSnapshot>(stored);
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saveStatus, setSaveStatus] = React.useState<'saved' | 'error' | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);

  const hasUnsavedChanges = React.useMemo(() => editing && !isSameLayout(stored, draft), [editing, stored, draft]);

  /** Shows a layout that came from the server and drops any draft. */
  const replace = React.useCallback((layout: StoredLayout) => {
    setStored(layout);
    setDraft(layout);
  }, []);

  /** Without a product there are no widgets to arrange. */
  const clear = React.useCallback(() => {
    const withoutWidgets = <T extends LayoutSnapshot>(layout: T): T => ({ ...layout, preferences: [], version: 1 });
    setStored(withoutWidgets);
    setDraft(withoutWidgets);
  }, []);

  /** Leaves customize mode because other data is being loaded. */
  const abandonEditing = React.useCallback(() => {
    setEditing(false);
    setSaveStatus(null);
    setSaving(false);
  }, []);

  /** Another tab stored a newer version, so this draft can no longer be saved. */
  const reportConflict = React.useCallback(() => {
    setSaveStatus('error');
    setMessage(CHANGED_ELSEWHERE[locale]);
  }, [locale]);

  const startEditing = (preferences: DashboardWidgetPreference[]) => {
    setStored(current => ({ ...current, preferences }));
    setDraft({ preferences, version: stored.version, rowHeight: stored.rowHeight });
    setSaveStatus(null);
    setMessage(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setMessage(null);
    setDraft(stored);
    setSaveStatus(null);
    setEditing(false);
  };

  const changeDraft = (change: Partial<Pick<LayoutSnapshot, 'preferences' | 'rowHeight'>>) => {
    setDraft(current => ({ ...current, ...change }));
    setSaveStatus(null);
  };

  return {
    stored,
    draft,
    editing,
    saving,
    saveStatus,
    message,
    hasUnsavedChanges,
    replace,
    clear,
    abandonEditing,
    reportConflict,
    startEditing,
    cancelEditing,
    changeDraft,
    setEditing,
    setSaving,
    setSaveStatus,
  };
}

export type DashboardLayoutState = ReturnType<typeof useDashboardLayout>;
