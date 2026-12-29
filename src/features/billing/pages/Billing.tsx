import React from 'react';
import { useProduct } from '@/context/ProductContext';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { BillingPageView } from '../components/BillingPageView';
import { useBillingOverview } from '../hooks/useBillingOverview';

const Billing: React.FC = () => {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const { currentAccountName, canManageBilling, accountsLoading, isLoading: productsLoading } = useProduct();
  const { overview, isLoading, error, accessDenied, refresh } = useBillingOverview();
  return (
    <BillingPageView
      theme={theme}
      locale={locale}
      overview={overview}
      isLoading={isLoading || accountsLoading || productsLoading}
      error={error}
      canManageBilling={canManageBilling === true && !accessDenied}
      currentAccountName={currentAccountName}
      onRefresh={() => void refresh()}
    />
  );
};
export default Billing;
