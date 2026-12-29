import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';

const TONES = {
  light: {
    card: 'border-slate-200 bg-white',
    eyebrow: 'border-slate-200 bg-white/92 text-slate-500',
    product: 'bg-white text-slate-600 ring-1 ring-slate-200',
    separator: 'text-slate-300',
    scope: 'text-slate-700',
    actions: 'border-slate-200 bg-white',
    actionsLabel: 'text-slate-400',
  },
  dark: {
    card: 'border-slate-800 bg-slate-900',
    eyebrow: 'border-slate-800 bg-slate-950/70 text-slate-400',
    product: 'bg-slate-800/90 text-slate-300 ring-1 ring-white/5',
    separator: 'text-slate-700',
    scope: 'text-slate-300',
    actions: 'border-slate-800 bg-slate-950/45',
    actionsLabel: 'text-slate-500',
  },
};

/** The former header of the sprints tab. It is always hidden: the page header shows the same facts and actions. */
export function HiddenSprintOverview({
  productName,
  sectionTitle,
  taskCount,
  sprintCount,
  onPlanSprint,
}: {
  productName: string | null | undefined;
  sectionTitle: string;
  taskCount: number;
  sprintCount: number;
  onPlanSprint: () => void;
}) {
  const navigate = useNavigate();
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const tones = TONES[theme];
  const separator = <span className={tones.separator}>•</span>;

  return (
    <div className={`hidden overflow-hidden rounded-xl border p-3.5 md:px-4 md:py-4 ${tones.card}`}>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${tones.eyebrow}`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-3.5 w-3.5"
              >
                <path d="M4 7h16" />
                <path d="M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4Z" />
                <path d="M8 12h8" />
                <path d="M8 16h5" />
              </svg>
              <span>{translate(locale, 'ui.taskBacklogList.sprintPlanning')}</span>
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${tones.product}`}
            >
              {productName || translate(locale, 'ui.taskBacklogList.productSelected2')}
            </span>
          </div>

          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <h1 className={`text-[20px] font-semibold tracking-tight sm:text-[24px] ${workspace.textPrimary}`}>
              {translate(locale, 'ui.taskBacklogList.sprintBacklog')}
            </h1>
          </div>

          <p className={`mt-1 text-sm ${workspace.textSecondary}`}>
            {translate(locale, 'ui.taskBacklogList.moveBacklogWorkInto')}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-[11px]">
            <span className="text-slate-500">
              {taskCount} {translate(locale, 'ui.taskBacklogList.tasks')}
            </span>
            {separator}
            <span className="text-slate-500">
              {sprintCount} {translate(locale, 'ui.taskBacklogList.sprints')}
            </span>
            {separator}
            <span className="text-slate-500">
              {taskCount} <span className={`font-semibold ${tones.scope}`}>{sectionTitle}</span>
            </span>
          </div>
        </div>

        <div
          className={`flex w-full flex-col gap-2 rounded-xl border p-2 xl:w-auto xl:min-w-[252px] xl:max-w-[252px] ${tones.actions}`}
        >
          <div className={`px-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${tones.actionsLabel}`}>
            {translate(locale, 'ui.taskBacklogList.viewActions')}
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => navigate('/crm/task-management')}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary}`}
            >
              {translate(locale, 'ui.taskBacklogList.backBoard2')}
            </button>
            <button
              onClick={onPlanSprint}
              className="flex-1 rounded-lg border px-3 py-2 text-sm font-semibold border-blue-600 tr-button-primary bg-blue-600 text-white hover:bg-blue-700"
            >
              {translate(locale, 'ui.taskBacklogList.newSprint2')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
