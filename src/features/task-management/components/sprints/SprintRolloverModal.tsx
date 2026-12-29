import React from 'react';
import type { CompleteSprintOptions } from '@/features/task-backlog/api/sprintPlanningApi';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { translate } from '@/i18n';
import type { SprintItem } from '../../api/taskData';
import type { ProductColumn } from '../../types';
import { ActiveSprintPanel } from './ActiveSprintPanel';
import { PlanSprintForm, type PlanSprintFormProps } from './PlanSprintForm';

type SprintTab = 'active' | 'plan';

type SprintRolloverModalProps = Omit<PlanSprintFormProps, 'besideActiveSprint'> & {
  productName?: string;
  /** The active sprint; with onCompleteSprint it adds the "Active sprint" tab where the sprint is finished. */
  currentSprint?: SprintItem | null;
  /** Every sprint of the product; the planned ones after the active sprint are the carry-over targets. */
  sprints?: SprintItem[];
  columns?: ProductColumn[];
  /** Finishes the active sprint. Rejects when the server refuses, so the dialog can show why. */
  onCompleteSprint?: (options: CompleteSprintOptions) => Promise<void>;
};

/**
 * Sprint management on the board: finish the active sprint (what happens to unfinished work, whether the report is
 * emailed) or plan the next one. Planning uses the same fields, validation and wording as the Backlog's dialog.
 */
const SprintRolloverModal: React.FC<SprintRolloverModalProps> = props => {
  const { creatingSprint, locale, productName, currentSprint, onClose, onCompleteSprint } = props;
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const dialogTitleId = React.useId();
  const tabsId = React.useId();
  const canFinish = Boolean(currentSprint && onCompleteSprint);
  const [tab, setTab] = React.useState<SprintTab>(canFinish ? 'active' : 'plan');
  const [busy, setBusy] = React.useState(false);
  const tr = (key: string, values?: Record<string, string | number>) =>
    translate(locale, `ui.sprintRolloverModal.${key}`, values);
  const locked = creatingSprint || busy;
  useDialogFocus(true, dialogRef, () => {
    if (!locked) onClose();
  });
  const tabs: Array<{ id: SprintTab; label: string }> = [
    { id: 'active', label: tr('tabActive') },
    { id: 'plan', label: tr('tabPlan') },
  ];
  const subtitle = [productName, currentSprint ? tr('subtitleActive', { name: currentSprint.name }) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget && !locked) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        aria-busy={locked}
        tabIndex={-1}
        className="sprint-dialog sprint-manage-dialog"
      >
        <header className="sprint-manage-header">
          <div className="sprint-manage-heading">
            <div className="min-w-0">
              <h2 id={dialogTitleId}>{canFinish ? tr('title') : translate(locale, 'sprintWorkspace.plan')}</h2>
              <p>{canFinish ? subtitle : translate(locale, 'sprintWorkspace.planHint')}</p>
            </div>
            <button
              type="button"
              className="task-column-form-close"
              disabled={locked}
              aria-label={translate(locale, 'ui.taskEditorModal.close')}
              onClick={onClose}
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          {canFinish && (
            <div role="tablist" aria-label={tr('tabs')} className="sprint-manage-tabs">
              {tabs.map(item => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`${tabsId}-${item.id}`}
                  aria-selected={tab === item.id}
                  aria-controls={`${tabsId}-panel`}
                  tabIndex={tab === item.id ? 0 : -1}
                  disabled={locked}
                  onClick={() => setTab(item.id)}
                  onKeyDown={event => {
                    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                      const next = item.id === 'active' ? 'plan' : 'active';
                      setTab(next);
                      document.getElementById(`${tabsId}-${next}`)?.focus();
                    }
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </header>
        <div
          id={`${tabsId}-panel`}
          role={canFinish ? 'tabpanel' : undefined}
          aria-labelledby={canFinish ? `${tabsId}-${tab}` : undefined}
        >
          {canFinish && tab === 'active' && currentSprint && onCompleteSprint ? (
            <ActiveSprintPanel
              sprint={currentSprint}
              sprints={props.sprints ?? []}
              columns={props.columns ?? []}
              locale={locale}
              onBusyChange={setBusy}
              onClose={onClose}
              onComplete={onCompleteSprint}
            />
          ) : (
            <PlanSprintForm
              sprintForm={props.sprintForm}
              creatingSprint={creatingSprint}
              openItemsCount={props.openItemsCount}
              hasCurrentSprint={props.hasCurrentSprint}
              besideActiveSprint={canFinish}
              locale={locale}
              onClose={onClose}
              onSprintFormChange={props.onSprintFormChange}
              onCreateSprint={props.onCreateSprint}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default SprintRolloverModal;
