import { buildOnboardingSteps } from '../onboardingSteps';

const options = {
  locale: 'en' as const,
  productId: 5,
  facts: null,
  hasActiveSprint: true,
  canCreateTask: true,
  canInvite: true,
};

test('offers only the steps that the user is allowed to do', () => {
  const ids = (overrides: Partial<typeof options>) =>
    buildOnboardingSteps({ ...options, ...overrides }).map(step => step.id);
  expect(ids({})).toEqual(['product', 'task', 'invite', 'assign', 'complete']);
  expect(ids({ canInvite: false })).toEqual(['product', 'task', 'complete']);
  expect(ids({ canCreateTask: false })).toEqual(['product', 'invite', 'assign']);
});

test('only the product step is done while the progress is unknown', () => {
  expect(buildOnboardingSteps(options).map(step => step.done)).toEqual([true, false, false, false, false]);
  const known = buildOnboardingSteps({ ...options, facts: [true, false, true, false] });
  expect(known.map(step => step.done)).toEqual([true, true, false, true, false]);
});

test('the first task goes to the backlog without an active sprint', () => {
  const href = (hasActiveSprint: boolean) => buildOnboardingSteps({ ...options, hasActiveSprint })[1].href;
  expect(href(true)).toBe('/crm/task-management?newTask=1');
  expect(href(false)).toBe('/crm/task-management?newTask=1&backlog=1');
});
