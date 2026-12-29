import { getPublishedPlans } from '../planCatalog';

test('an unavailable catalog never invents price or plans', () => {
  expect(getPublishedPlans({})).toEqual([]);
  expect(getPublishedPlans({ availablePlans: [{ code: 'premium' }] })).toEqual([]);
});
test('published server catalog preserves custom plans and prices', () => {
  expect(
    getPublishedPlans({
      availablePlans: [
        { code: 'custom', name: 'Custom', currency: 'TRY', priceMonthlyDecimal: 799 },
        { code: 'free', currency: 'TRY', priceMonthlyDecimal: 0 },
        { code: 'custom', currency: 'USD', priceMonthlyDecimal: 5 },
      ],
    }),
  ).toEqual([
    { code: 'custom', name: 'Custom', currency: 'TRY', priceMonthlyDecimal: 799 },
    { code: 'free', currency: 'TRY', priceMonthlyDecimal: 0 },
  ]);
});

test('Free SaaS only publishes a real zero-price Free plan, including with legacy premium rows', () => {
  const overview = {
    deploymentType: 'SaaS',
    planCode: 'premium',
    availablePlans: [
      { code: 'premium', currency: 'TRY', priceMonthlyDecimal: 0 },
      { code: 'custom', currency: 'TRY', priceMonthlyDecimal: 799 },
      { code: 'free', currency: 'TRY', priceMonthlyDecimal: 0 },
    ],
  };
  expect(getPublishedPlans(overview)).toEqual([{ code: 'free', currency: 'TRY', priceMonthlyDecimal: 0 }]);
  expect(overview.planCode).toBe('premium'); // Existing subscription data is not rewritten.
});

test('a SaaS build cannot show paid plans when the API deployment label is absent', () => {
  expect(
    getPublishedPlans({ availablePlans: [{ code: 'premium', currency: 'TRY', priceMonthlyDecimal: 799 }] }, true),
  ).toEqual([]);
  expect(
    getPublishedPlans({ availablePlans: [{ code: 'free', currency: 'TRY', priceMonthlyDecimal: 5 }] }, true),
  ).toEqual([]);
});
