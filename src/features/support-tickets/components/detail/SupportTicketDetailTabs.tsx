import React from 'react';
import { translate } from '@/i18n';
import type { TicketDetailTab } from '../../types';

export const ticketTabId = (ticketId: number, tab: TicketDetailTab) => `support-tab-${ticketId}-${tab}`;
export const ticketTabPanelId = (ticketId: number) => `support-tabpanel-${ticketId}`;

/** Index the key moves to, before wrapping around; null for keys that do not move between tabs. */
function targetIndex(key: string, current: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
      return current + 1;
    case 'ArrowLeft':
      return current - 1;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

type Props = {
  ticketId: number;
  activeTab: TicketDetailTab;
  counts: { responses: number; attachments: number; history: number };
  locale: string;
  onSelect: (tab: TicketDetailTab) => void;
};

export default function SupportTicketDetailTabs({ ticketId, activeTab, counts, locale, onSelect }: Props) {
  const tx = (key: string) => translate(locale, `supportDetail.${key}`);
  const tabs: Array<{ key: TicketDetailTab; label: string; count: number | null }> = [
    { key: 'responses', label: tx('conversation'), count: counts.responses },
    { key: 'details', label: tx('details'), count: null },
    // Files and history load when their tab opens, so zero means "not known yet".
    { key: 'attachments', label: tx('assets'), count: counts.attachments || null },
    { key: 'history', label: tx('timeline'), count: counts.history || null },
  ];

  const onKeyDown = (event: React.KeyboardEvent) => {
    const next = targetIndex(
      event.key,
      tabs.findIndex(tab => tab.key === activeTab),
      tabs.length,
    );
    if (next === null) return;
    event.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    onSelect(target.key);
    window.setTimeout(() => document.getElementById(ticketTabId(ticketId, target.key))?.focus(), 0);
  };

  return (
    <div className="support-detail-tabs" role="tablist" tabIndex={-1} aria-label={tx('sections')} onKeyDown={onKeyDown}>
      {tabs.map(tab => (
        <button
          key={tab.key}
          id={ticketTabId(ticketId, tab.key)}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.key}
          aria-controls={ticketTabPanelId(ticketId)}
          tabIndex={activeTab === tab.key ? 0 : -1}
          onClick={() => onSelect(tab.key)}
        >
          {tab.label}
          {tab.count !== null ? <span className="support-detail-tab-count">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
