import { WORK_NAVIGATION, isWorkModuleVisible } from '../workNavigation';

const access = {
  productOnlyMode: false,
  isRestrictedSupportUser: false,
  canAccessDeliveryControl: false,
  canAccessCustomerTicketPlugin: false,
  canAccessCustomerPages: false,
};
it('shares the Sidebar module catalog without granting optional module access', () => {
  expect(WORK_NAVIGATION.filter(item => isWorkModuleVisible(item.path, access)).map(item => item.label)).toContain(
    'taskManagement',
  );
  expect(isWorkModuleVisible('/crm/delivery-control', access)).toBe(false);
  expect(isWorkModuleVisible('/crm/customer-ticket-reporting', access)).toBe(false);
  expect(isWorkModuleVisible('/unknown', access)).toBe(false);
});
it('keeps project and restricted support boundaries', () => {
  expect(WORK_NAVIGATION.some(item => isWorkModuleVisible(item.path, { ...access, productOnlyMode: true }))).toBe(
    false,
  );
  expect(
    WORK_NAVIGATION.filter(item => isWorkModuleVisible(item.path, { ...access, isRestrictedSupportUser: true })).map(
      item => item.label,
    ),
  ).toEqual(['supportRequests']);
});
