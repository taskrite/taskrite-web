import type { BillingOverview, BillingPlanSummary } from '../types';

function isFreeSaasOverview(overview: BillingOverview, saasDeployment = false): boolean {
  return saasDeployment || overview.deploymentType?.toLowerCase() === 'saas';
}

export function getPublishedPlans(overview: BillingOverview, saasDeployment = false): BillingPlanSummary[] {
  const seen = new Set<string>();
  return (overview.availablePlans ?? []).filter(plan => {
    const code = plan.code?.trim().toLowerCase();
    if (!code || seen.has(code)) return false;
    if (isFreeSaasOverview(overview, saasDeployment) && (code !== 'free' || plan.priceMonthlyDecimal !== 0))
      return false;
    seen.add(code);
    return (
      typeof plan.priceMonthlyDecimal === 'number' &&
      Number.isFinite(plan.priceMonthlyDecimal) &&
      plan.priceMonthlyDecimal >= 0 &&
      Boolean(plan.currency?.trim())
    );
  });
}
