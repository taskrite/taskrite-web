import { chatShareTaskHref, readShareTaskId, withoutShareTask } from '../taskShareIntent';

test('share-task intent round trips through the chat URL and rejects junk', () => {
  expect(chatShareTaskHref(42)).toBe('/crm/chat?shareTaskId=42');
  expect(readShareTaskId('?shareTaskId=42&groupId=3')).toBe(42);
  expect(readShareTaskId('?shareTaskId=0')).toBeNull();
  expect(readShareTaskId('?shareTaskId=12abc')).toBeNull();
  expect(readShareTaskId('')).toBeNull();
  expect(withoutShareTask('?shareTaskId=42&groupId=3')).toBe('?groupId=3');
  expect(withoutShareTask('?shareTaskId=42')).toBe('');
});
