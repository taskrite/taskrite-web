import { formatCheckoutCurrency, highlightedFeatures, includedUsers, quoteLineForItem } from '../cartQuote';
import type { CheckoutCartItem, CheckoutQuote } from '../../types';

const item: CheckoutCartItem = { id: 7, includedUsers: 3, features: [{ featureKey: 'MaxUsers', limitValue: 2 }] };

describe('cart quote', () => {
  it('matches a quote line by id before falling back to its position', () => {
    const quote: CheckoutQuote = { lines: [{ id: 1 }, { id: '7', subtotal: 9 }] };

    expect(quoteLineForItem(quote, item, 0)?.subtotal).toBe(9);
    expect(quoteLineForItem(quote, { id: 99 }, 0)?.id).toBe(1);
    expect(quoteLineForItem(null, item, 0)).toBeUndefined();
  });

  it('reads the user limit from the quote, the cart item and the plan feature, in that order', () => {
    expect(includedUsers(item, { lines: [{ id: 7, includedUsers: 5 }] }, 0)).toBe(5);
    expect(includedUsers(item, null, 0)).toBe(3);
    expect(includedUsers({ ...item, includedUsers: null }, null, 0)).toBe(2);
    expect(includedUsers({ id: 1 }, null, 0)).toBeNull();
  });

  it('lists at most six enabled features and leaves out the user limit', () => {
    const features = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(featureKey => ({ featureKey }));

    expect(
      highlightedFeatures([{ featureKey: ' maxUsers ' }, { featureKey: 'off', isEnabled: false }, ...features]),
    ).toEqual(features.slice(0, 6));
  });

  it('formats amounts with two decimals in the interface language', () => {
    expect(formatCheckoutCurrency(12, 'USD', 'en')).toBe('$12.00');
    expect(formatCheckoutCurrency(null, '', 'en')).toBe('$0.00');
  });
});
