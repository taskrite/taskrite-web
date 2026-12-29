import { isSaaSDeployment } from '@/config/deployment';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { findBillingUsage, isUsageAtLimit, useBillingOverview } from '@/features/billing/hooks/useBillingOverview';

/** Plan quotas of the current workspace and whether the user may create another product in it. */
export function useProductQuota() {
  const { locale } = useI18n();
  const { canAccessSmtpSettings } = useWorkspaceExperience();
  const { currentAccountId, canManageBilling, canCreateAccountProduct } = useProduct();
  const { overview, refresh } = useBillingOverview({ entitlementsOnly: !canManageBilling });

  // The overview of the previous workspace stays loaded for a moment after switching.
  const billing = !isSaaSDeployment || overview?.accountId === currentAccountId ? overview : null;
  const productUsage = findBillingUsage(billing, 'MaxProducts');
  const userUsage = findBillingUsage(billing, 'MaxUsers');
  const productLimitReached = isUsageAtLimit(productUsage);
  const hasCreationRight = isSaaSDeployment ? canCreateAccountProduct : canAccessSmtpSettings;

  return {
    billing,
    refreshBilling: refresh,
    hasCreationRight,
    canCreateProduct: hasCreationRight && !productLimitReached && (!isSaaSDeployment || !!billing),
    productLimitReached,
    productLimitMessage:
      productUsage?.limitValue != null
        ? `${locale === 'tr' ? 'Ürün kotası doldu' : 'Product limit reached'} (${productUsage.usedValue ?? 0}/${productUsage.limitValue}).`
        : '',
    userLimit: isUsageAtLimit(userUsage)
      ? { used: userUsage?.usedValue ?? 0, limit: userUsage?.limitValue ?? 0 }
      : null,
  };
}
