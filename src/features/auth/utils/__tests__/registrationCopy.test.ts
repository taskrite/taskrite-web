import { getRegistrationCopy, registrationErrorMessage } from '../registrationCopy';

test.each(['tr', 'en'])('registration validation and status text is complete for %s', locale => {
  const copy = getRegistrationCopy(locale);
  expect(Object.values(copy).every(value => value.trim().length > 0)).toBe(true);
  expect(registrationErrorMessage(null, locale)).toBe(copy.failed);
  expect(registrationErrorMessage('Password must be at least 8 characters.', locale)).toBe(copy.password);
});
test('server validation follows locale and unknown technical errors use safe feedback', () => {
  expect(registrationErrorMessage('This username is already in use.', 'tr')).toBe(
    'Bu kullanıcı adı zaten kullanılıyor.',
  );
  expect(registrationErrorMessage('This username is already in use.', 'en')).toBe('This username is already in use.');
  expect(registrationErrorMessage('Specific server error', 'tr')).toBe(getRegistrationCopy('tr').failed);
  expect(registrationErrorMessage('toString', 'en')).toBe(getRegistrationCopy('en').failed);
  expect(getRegistrationCopy('unknown')).toBe(getRegistrationCopy('en'));
});
