import type React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { BillingProfile, CheckoutCart, CheckoutQuote, PaymentProvider } from '../../types';
import { CheckoutPageView } from '../CheckoutPageView';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));

const cart: CheckoutCart = {
  id: 'cart-1',
  currency: 'USD',
  items: [{ id: 'item-1', planCode: 'premium', planName: 'Premium', billingInterval: 'monthly', quantity: 1 }],
};
const quote: CheckoutQuote = { currency: 'USD', subtotal: 10, taxTotal: 2, grandTotal: 12, changed: false };
const person = {
  billingType: 'individual',
  firstName: 'Ada',
  lastName: 'Lale',
  email: 'ada@example.com',
  countryCode: 'TR',
  city: 'Istanbul',
  addressLine1: 'Address',
} as const;
const profiles: BillingProfile[] = [
  { ...person, id: 1, profileName: 'First' },
  { ...person, id: 2, profileName: 'Second', isDefault: true },
];
const provider: PaymentProvider = {
  code: 'stripe',
  displayName: 'Stripe',
  isEnabled: true,
  isConfigured: true,
  supportedCurrencies: ['USD'],
};

function renderCheckout(overrides: Partial<React.ComponentProps<typeof CheckoutPageView>> = {}) {
  const props: React.ComponentProps<typeof CheckoutPageView> = {
    theme: 'light',
    locale: 'en',
    cart,
    quote,
    billingProfiles: profiles,
    paymentProviders: [provider],
    isLoading: false,
    isSaving: false,
    error: null,
    onRefresh: jest.fn(),
    onSaveProfile: jest.fn(),
    onDeleteProfile: jest.fn(),
    onSetDefaultProfile: jest.fn(),
    onRemoveItem: jest.fn(),
    onCreateOrder: jest.fn().mockResolvedValue({ orderNumber: 'ORD-1' }),
    ...overrides,
  };
  const view = render(<CheckoutPageView {...props} />);
  return { props, update: (next: Partial<typeof props>) => view.rerender(<CheckoutPageView {...props} {...next} />) };
}

const continueButton = () => screen.getByRole('button', { name: 'Continue' });
const goToReview = () => {
  for (let step = 0; step < 3; step += 1) fireEvent.click(continueButton());
};

describe('CheckoutPageView', () => {
  it('orders with the default profile and the compatible provider', async () => {
    const { props } = renderCheckout();
    goToReview();
    fireEvent.click(screen.getByRole('button', { name: 'Prepare payment' }));

    await screen.findByText('ORD-1');
    expect(props.onCreateOrder).toHaveBeenCalledTimes(1);
    expect(props.onCreateOrder).toHaveBeenCalledWith({
      cartId: 'cart-1',
      billingProfileId: 2,
      providerCode: 'stripe',
      idempotencyKey: expect.any(String),
    });
  });

  it('explains a failed quote and does not leave the cart', () => {
    renderCheckout({ quote: null, loadErrors: { quote: 'Quote failed' } });

    expect(screen.getByText('Quote failed')).toBeInTheDocument();
    expect(continueButton()).toBeDisabled();
  });

  it('returns to the billing step when the selected profile disappears', async () => {
    const { update } = renderCheckout();
    goToReview();
    update({ billingProfiles: [profiles[0]] });

    expect(await screen.findByRole('heading', { name: 'Saved billing profiles' })).toBeInTheDocument();
  });

  it('selects a saved profile and closes the editor', async () => {
    const saved = { ...profiles[0], profileName: 'First edited' };
    const { props } = renderCheckout({ onSaveProfile: jest.fn().mockResolvedValue(saved) });
    fireEvent.click(continueButton());
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save profile' })).not.toBeInTheDocument());
    expect(props.onSaveProfile).toHaveBeenCalledWith(
      expect.objectContaining({ profileName: 'First', replaceTaxNumber: false }),
      1,
    );
  });
});
