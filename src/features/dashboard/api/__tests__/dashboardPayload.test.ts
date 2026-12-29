import { layoutToPreferences, normalizeDashboardContext, normalizeDashboardDepartment } from '../dashboardPayload';

test.each([
  ['Yazılım / YAZILIM', 'SOFTWARE'],
  ['IT', 'IT'],
  ['IT operations', 'OPERATIONS'],
  ['Human resources', 'HR'],
  ['customer-support', 'SUPPORT'],
  ['Business analysis', 'BUSINESS_ANALYSIS'],
  ['R&D', 'RANDD'],
  ['  ', 'GENERAL'],
])('department code %s is read as %s', (code, expected) => {
  expect(normalizeDashboardDepartment({ code }).code).toBe(expected);
});

test('access counts as confirmed only with a department and a permission list', () => {
  const isConfirmed = (payload: unknown) => normalizeDashboardContext(payload, 1).authorizationConfirmed;
  expect(isConfirmed({ ActiveDepartment: { Id: 1 }, Permissions: [] })).toBe(true);
  expect(isConfirmed({ activeDepartment: { id: 1 } })).toBe(false);
  expect(isConfirmed({ activeDepartment: [], permissions: [] })).toBe(false);
  expect(isConfirmed({ permissions: [] })).toBe(false);
  expect(isConfirmed(null)).toBe(false);
});

test('a stored layout is read in either casing and with or without its wrapper', () => {
  const expected = [{ widgetKey: 'my-work', isVisible: true, position: 14, x: 2, y: 1, w: 6, h: 3 }];
  expect(
    layoutToPreferences({ widgets: [{ key: 'my-work', visible: true, x: 2, y: 1, w: 6, h: 3 }] } as never),
  ).toEqual(expected);
  expect(
    layoutToPreferences({ Layout: { Widgets: [{ Key: 'my-work', Visible: true, X: 2, Y: 1, W: 6, H: 3 }] } } as never),
  ).toEqual(expected);
  expect(layoutToPreferences(null)).toEqual([]);
});
