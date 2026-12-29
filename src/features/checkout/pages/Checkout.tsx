import React from 'react';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useTheme } from '@/context/ThemeContext';
import { CheckoutPageView } from '../components/CheckoutPageView';
import { useCheckout } from '../hooks/useCheckout';

const Checkout: React.FC = () => {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [searchParams] = useSearchParams();
  const planCode = searchParams.get('plan');
  const checkout = useCheckout(planCode);

  const notify = React.useCallback(
    async <T,>(action: () => Promise<T>, successMessage: string) => {
      try {
        const result = await action();
        addNotification(successMessage, 'success');
        return result;
      } catch (err) {
        addNotification(getApiErrorMessage(err, { locale, operation: 'billing.manage' }), 'error');
        throw err;
      }
    },
    [addNotification, locale],
  );

  const savedMessage = locale === 'tr' ? 'Fatura profili kaydedildi' : 'Billing profile saved';
  const deletedMessage = locale === 'tr' ? 'Fatura profili silindi' : 'Billing profile deleted';
  const defaultMessage = locale === 'tr' ? 'Varsayılan profil güncellendi' : 'Default profile updated';

  return (
    <CheckoutPageView
      theme={theme}
      locale={locale}
      cart={checkout.cart}
      quote={checkout.quote}
      billingProfiles={checkout.billingProfiles}
      paymentProviders={checkout.paymentProviders}
      isLoading={checkout.isLoading}
      isSaving={checkout.isSaving}
      error={checkout.error}
      loadErrors={checkout.loadErrors}
      onRefresh={() => void checkout.refresh()}
      onSaveProfile={(payload, id) => notify(() => checkout.saveProfile(payload, id), savedMessage)}
      onDeleteProfile={id => notify(() => checkout.deleteProfile(id), deletedMessage)}
      onSetDefaultProfile={id => notify(() => checkout.setDefaultProfile(id), defaultMessage)}
      onRemoveItem={checkout.removeItem}
      onCreateOrder={checkout.createOrder}
    />
  );
};

export default Checkout;
