import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { SprintItem, TaskItem } from '@/features/task-management';
import { translate } from '@/i18n';
import type { SprintSection } from '../types';
import { createSprintText } from '../utils/backlogText';
import { BacklogInsights } from './BacklogInsights';
import { SELECT_FOCUS_RING } from './controlStyles';

/** Key figures of the product's sprints and detailed analytics for one of them. */
export function InsightsTab({
  productId,
  activeSprint,
  plannedSprintCount,
  sections,
  currentSection,
  selectedSectionId,
  onSelectSection,
  sectionTasks,
  isDone,
  refreshVersion,
}: {
  productId: number;
  activeSprint: SprintItem | null;
  plannedSprintCount: number;
  sections: SprintSection[];
  currentSection: SprintSection;
  selectedSectionId: string;
  onSelectSection: (sectionId: string) => void;
  /** Loaded tasks of the selected section. */
  sectionTasks: TaskItem[];
  isDone: (task: TaskItem) => boolean;
  refreshVersion: number;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const sprintText = createSprintText(locale);
  const plannerText = (key: string) => translate(locale, `auto.taskBacklogPlanner_${key}`);
  const activeSprintHint = activeSprint ? activeSprint.goal || sprintText('noGoal') : plannerText('noActiveSprint');
  const metrics = [
    {
      label: plannerText('activeSprint'),
      value: activeSprint?.name || plannerText('none'),
      hint: activeSprintHint,
    },
    { label: plannerText('plannedSprints'), value: plannedSprintCount, hint: plannerText('futureScope') },
    {
      label: plannerText('loadedCompletedSp'),
      value: sectionTasks.filter(isDone).reduce((sum, task) => sum + (task.storyPoints ?? 0), 0),
      hint: plannerText('currentSelectedSection'),
    },
    {
      label: plannerText('unestimatedLoadedTasks'),
      value: sectionTasks.filter(task => task.storyPoints == null).length,
      hint: plannerText('currentSelectedSection'),
    },
  ];

  return (
    <div className="px-4 py-4 sm:px-6 lg:px-8">
      <div className={`rounded-md border p-5 shadow-[0_18px_46px_-42px_rgba(15,23,42,0.38)] ${workspace.surface}`}>
        <div className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
          {plannerText('insightsTab')}
        </div>
        <h2 className={`mt-2 text-lg font-semibold ${workspace.textPrimary}`}>{plannerText('insightsTitle')}</h2>
        <p className={`mt-1 max-w-3xl text-sm ${workspace.textSecondary}`}>{plannerText('insightsDescription')}</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {metrics.map(metric => (
            <div
              key={metric.label}
              className="rounded-md border p-4 border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-950/35"
            >
              <div className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${workspace.textMuted}`}>
                {metric.label}
              </div>
              <div className={`mt-2 truncate text-2xl font-semibold ${workspace.textPrimary}`}>{metric.value}</div>
              <div className={`mt-1 text-xs ${workspace.textSecondary}`}>{metric.hint}</div>
            </div>
          ))}
        </div>
        <label className={`mt-4 flex flex-wrap items-center gap-2 text-sm ${workspace.textSecondary}`}>
          {sprintText('analysisScope')}
          <select
            aria-label={sprintText('analysisScope')}
            value={selectedSectionId}
            onChange={event => onSelectSection(event.target.value)}
            className={`rounded-md border px-3 py-2 ${SELECT_FOCUS_RING} ${workspace.inputSoft}`}
          >
            {sections.map(section => (
              <option key={section.id} value={section.id}>
                {section.title}
              </option>
            ))}
          </select>
        </label>
        <BacklogInsights
          key={`${productId}-${selectedSectionId}`}
          productId={productId}
          sprint={currentSection.sprint ?? null}
          theme={theme}
          locale={locale}
          isTaskCompleted={isDone}
          refreshVersion={refreshVersion}
        />
      </div>
    </div>
  );
}
