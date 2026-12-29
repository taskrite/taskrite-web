import React from 'react';

const STORAGE_KEY = 'taskrite.support.inspector';

function readCollapsed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

function storeCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, collapsed ? 'collapsed' : 'open');
  } catch {
    /* preference only */
  }
}

/** Whether the side panel of the ticket page is collapsed; remembered in this browser. */
export function useInspectorPreference() {
  const [collapsed, setCollapsed] = React.useState(readCollapsed);
  const change = (next: boolean) => {
    storeCollapsed(next);
    setCollapsed(next);
  };
  return { collapsed, expand: () => change(false), toggle: () => change(!collapsed) };
}
