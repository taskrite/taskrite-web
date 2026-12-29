import { usePluginFeatureAccess } from './usePluginFeatureAccess';
import { PLUGIN_FEATURE_KEYS } from '@/features/entitlements';

export function useCustomerTicketPluginAccess() {
  return usePluginFeatureAccess(PLUGIN_FEATURE_KEYS.customerTicket);
}
