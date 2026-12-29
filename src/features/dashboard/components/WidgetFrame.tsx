import type { ReactNode } from 'react';
import InsightsOutlinedIcon from '@/components/icons/material/InsightsOutlined';
import type { ThemeMode } from './toneClasses';

type WidgetFrameProps = {
  theme: ThemeMode;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  children: ReactNode;
};

export function WidgetFrame({ theme, title, subtitle, icon, children }: WidgetFrameProps) {
  return (
    <section className="de-v2-widget flex h-full min-h-0 min-w-0 flex-col rounded-lg border de-dashboard-card">
      <div className="de-v2-widget-heading flex min-h-[48px] items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${theme === 'dark' ? 'bg-blue-400/10 text-blue-300' : 'bg-blue-50 text-blue-600'}`}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <h2 className="break-words text-sm font-semibold de-dashboard-primary">{title}</h2>
            {subtitle ? <p className="mt-0.5 break-words text-xs de-dashboard-muted">{subtitle}</p> : null}
          </div>
        </div>
      </div>
      <div className="de-v2-widget-body min-h-0 min-w-0 flex-1 overflow-auto px-4 pb-3">{children}</div>
    </section>
  );
}

export function EmptyBlock({ theme, children }: { theme: ThemeMode; children: ReactNode }) {
  return (
    <div
      className={`flex max-w-xl items-center gap-2 rounded-lg border px-3 py-1.5 text-xs leading-5 ${
        theme === 'dark'
          ? 'border-slate-800 bg-slate-900/50 text-slate-400'
          : 'border-slate-200/70 bg-slate-50 text-slate-500'
      }`}
    >
      <InsightsOutlinedIcon className="shrink-0 text-[16px]" />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}
