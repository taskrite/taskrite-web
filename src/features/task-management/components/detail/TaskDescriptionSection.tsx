import { translateFor } from '@/i18n';
import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { safeMarkdownUrlTransform } from '@/lib/security/markdownSecurity';
import type { TaskDetailDrawerProps } from './TaskDetailDrawer';
export default function TaskDescriptionSection(props: TaskDetailDrawerProps) {
  const {
    locale,
    t,
    selectedTask,
    isEditingDetailDescription,
    onStartEditDescription,
    editDetailAreaRef,
    editDetailText,
    onEditDetailTextChange,
    onCancelEditDescription,
    onSaveDescription,
  } = props;
  return (
    <section className="task-description task-workspace-section">
      <SectionHeader title={translateFor(locale.startsWith('tr'), 'ui.taskDescriptionSection.description')}>
        {!isEditingDetailDescription ? (
          <button
            type="button"
            onClick={onStartEditDescription}
            className={`text-xs font-semibold text-sky-700 hover:text-sky-900 dark:text-sky-300 dark:hover:text-sky-200`}
          >
            {translateFor(locale.startsWith('tr'), 'ui.taskDescriptionSection.edit')}
          </button>
        ) : null}
      </SectionHeader>
      {isEditingDetailDescription ? (
        <div className="space-y-2">
          <textarea
            aria-label={translateFor(locale.startsWith('tr'), 'ui.taskDescriptionSection.editDescription')}
            ref={editDetailAreaRef}
            value={editDetailText}
            onChange={event => onEditDetailTextChange(event.target.value)}
            rows={7}
            className={`w-full resize-y rounded-md border px-3 py-2 text-sm outline-none border-tr-border bg-tr-surface text-tr-text-primary`}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancelEditDescription}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold bg-tr-surface-hover text-tr-text-secondary`}
            >
              {t('taskManagement.cancel')}
            </button>
            <button type="button" onClick={onSaveDescription} className="task-primary-button">
              {translateFor(locale.startsWith('tr'), 'ui.taskDescriptionSection.save')}
            </button>
          </div>
        </div>
      ) : selectedTask.description ? (
        <div className={`prose prose-sm max-w-none ${'text-slate-700 dark:prose-invert dark:text-slate-300'}`}>
          <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} urlTransform={safeMarkdownUrlTransform}>
            {selectedTask.description}
          </ReactMarkdown>
        </div>
      ) : (
        <button
          type="button"
          onClick={onStartEditDescription}
          className={`w-full rounded-md border border-dashed px-4 py-4 text-left text-sm border-slate-200 text-slate-500 hover:bg-white dark:border-slate-800 dark:text-slate-500 dark:hover:bg-slate-900`}
        >
          {translateFor(locale.startsWith('tr'), 'ui.taskDescriptionSection.addDescription')}
        </button>
      )}
    </section>
  );
}
function SectionHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className={`text-base font-semibold text-slate-950 dark:text-slate-100`}>{title}</h2>
        {subtitle ? <p className={`mt-1 text-xs text-slate-500`}>{subtitle}</p> : null}
      </div>
      {children}
    </div>
  );
}
