import React from 'react';
import type { TaskDetailTab } from './TaskDetailDrawer';
export type DetailTabItem = { id: TaskDetailTab; label: string; count?: number | string; load?: () => void };
export default function TaskDetailTabs({
  tabs,
  value,
  onChange,
  label = 'Task sections',
}: {
  tabs: DetailTabItem[];
  value: TaskDetailTab;
  onChange: (tab: DetailTabItem) => void;
  label?: string;
}) {
  return (
    <div className="task-detail-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab, index) => (
        <button
          type="button"
          role="tab"
          id={`task-tab-${tab.id}`}
          aria-controls="task-section"
          aria-selected={value === tab.id}
          tabIndex={value === tab.id ? 0 : -1}
          key={tab.id}
          onClick={() => onChange(tab)}
          onKeyDown={event => {
            let next = index;
            if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
            else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = tabs.length - 1;
            else return;
            event.preventDefault();
            onChange(tabs[next]);
            document.getElementById(`task-tab-${tabs[next].id}`)?.focus();
          }}
        >
          <span>{tab.label}</span>
          {tab.count != null && <span className="task-tab-count">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}
