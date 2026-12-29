export const PLUGIN_FEATURE_KEYS = {
  customerTicket: 'Customer_Ticket',
} as const;

export type PluginFeatureKey = (typeof PLUGIN_FEATURE_KEYS)[keyof typeof PLUGIN_FEATURE_KEYS];
