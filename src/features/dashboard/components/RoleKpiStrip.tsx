import { getT } from '@/i18n';
import type { DashboardData } from '../types';
import type { DashboardRole } from '../utils/dashboardRole';
import { buildRoleKpis } from '../utils/roleKpis';

type RoleKpiStripProps = {
  userRole: DashboardRole;
  data: DashboardData | null;
  locale: 'tr' | 'en';
  onOpenTasks: () => void;
  onOpenSupport: () => void;
};

export function RoleKpiStrip({ userRole, data, locale, onOpenTasks, onOpenSupport }: RoleKpiStripProps) {
  if (!data) return null;
  const openTarget = { tasks: onOpenTasks, support: onOpenSupport };
  return (
    <section className="de-role-kpis" aria-label={getT(locale)('dashboardEnterprise.widgets.personal-summary.title')}>
      {buildRoleKpis(userRole, data, locale).map(kpi => {
        const body = (
          <>
            <span className="de-role-kpi-label">{kpi.label}</span>
            <span className="de-role-kpi-row">
              <strong>{kpi.value}</strong>
              <span title={kpi.hint}>{kpi.hint}</span>
            </span>
          </>
        );
        return kpi.opens ? (
          <button
            type="button"
            key={kpi.key}
            className="de-role-kpi"
            data-tone={kpi.tone}
            onClick={openTarget[kpi.opens]}
          >
            {body}
          </button>
        ) : (
          <div key={kpi.key} className="de-role-kpi" data-tone={kpi.tone}>
            {body}
          </div>
        );
      })}
    </section>
  );
}
