import { emailDeliveryMessage } from '../emailDeliveryMessage';

test.each(['queued', 'pending', 'sending', undefined])('%s never claims that email was sent', status => {
  expect(emailDeliveryMessage('registration', status, 'en')).toEqual({
    message: 'Your account was created. Email delivery is pending.',
    tone: 'info',
  });
});
test('failed registration preserves account success and explains retry', () => {
  expect(emailDeliveryMessage('registration', 'failed', 'tr')).toEqual({
    message: 'Hesabınız oluşturuldu. E-posta gönderilemedi. Bir süre sonra yeniden gönderim isteyin.',
    tone: 'warning',
  });
});
test('invitation sent and failed are distinct', () => {
  expect(emailDeliveryMessage('invitation', 'sent', 'en').tone).toBe('success');
  expect(emailDeliveryMessage('invitation', 'failed', 'en').tone).toBe('warning');
});

test('invitation queue and provider acceptance describe what the backend verified', () => {
  expect(emailDeliveryMessage('invitation', 'queued', 'en').message).toMatch(/queued for sending/);
  expect(emailDeliveryMessage('invitation', 'sent', 'en').message).toMatch(/The email was sent\./);
  expect(emailDeliveryMessage('invitation', 'sent', 'tr').message).toMatch(/E-posta gönderildi./);
});
