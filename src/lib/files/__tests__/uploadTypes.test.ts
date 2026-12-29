import { UPLOAD_ACCEPT } from '../uploadTypes';

test('file pickers offer exactly the types the API stores', () => {
  expect(UPLOAD_ACCEPT).toBe('.jpg,.jpeg,.png,.gif,.webp,.pdf,.txt,.docx,.xlsx');
});
