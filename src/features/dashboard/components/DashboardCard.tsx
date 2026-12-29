import type { ReactNode } from 'react';
import InsightsOutlinedIcon from '@/components/icons/material/InsightsOutlined';

export function DashboardCard({
  title,
  subtitle,
  icon,
  action,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`de-dashboard-card de-widget ${className}`}>
      <header className="de-widget-heading">
        <div className="de-widget-title">
          <span aria-hidden="true">{icon}</span>
          <div>
            <h2>{title}</h2>
            {subtitle && <p title={subtitle}>{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className="de-widget-body">{children}</div>
    </section>
  );
}

/** Compact empty state: what is missing, when it will appear, and (optionally) the one useful next step. */
export function DashboardEmpty({
  title,
  description,
  icon = <InsightsOutlinedIcon />,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="de-empty">
      <span className="de-empty-icon" aria-hidden="true">
        {icon}
      </span>
      <div>
        <p>{title}</p>
        {description && <span>{description}</span>}
      </div>
      {action && (
        <button type="button" className="de-empty-action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
