import { callReturnPath, isConversationOpen } from '../callNavigation';

test('minimizing returns to the page the call was opened from', () => {
  expect(callReturnPath({ returnTo: '/crm/tasks?view=board' }, 7)).toBe('/crm/tasks?view=board');
});

test.each([null, {}, { returnTo: 5 }, { returnTo: 'https://evil.test' }, { returnTo: '//evil.test' }])(
  'an unusable return target falls back to the conversation: %p',
  state => expect(callReturnPath(state, 7)).toBe('/crm/chat?groupId=7'),
);

test.each(['/\\evil.test', '/calls/other'])('%s is never a return target', returnTo => {
  expect(callReturnPath({ returnTo }, 7)).toBe('/crm/chat?groupId=7');
});

test('only the chat page with the same conversation counts as open', () => {
  expect(isConversationOpen({ pathname: '/crm/chat', search: '?groupId=7' }, 7)).toBe(true);
  expect(isConversationOpen({ pathname: '/crm/chat', search: '?groupId=8' }, 7)).toBe(false);
  expect(isConversationOpen({ pathname: '/crm/tasks', search: '?groupId=7' }, 7)).toBe(false);
  expect(isConversationOpen({ pathname: '/crm/chat', search: '' }, undefined)).toBe(false);
});
