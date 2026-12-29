import { normalizeLocale, type Locale } from '@/i18n';

const en = {
  required: 'Product workspace name, email, username, and password are required.',
  password: 'Password must be at least 8 characters.',
  failed: 'Registration could not be completed. Please check your details.',
  invalidEmail: 'Enter a valid email address.',
  rateLimit: 'Too many requests. Wait before trying again.',
  success: 'Workspace owner account created. A verification link was sent to your email.',
  network: 'We could not confirm whether your account was created. Try signing in before trying again.',
  creating: 'Creating...',
  creatingLabel: 'Creating account',
  strong: 'Strong',
  medium: 'Medium',
  weak: 'Weak',
};
const tr: typeof en = {
  required: 'Ürün çalışma alanı adı, e-posta, kullanıcı adı ve şifre gereklidir.',
  password: 'Şifre en az 8 karakter olmalıdır.',
  failed: 'Kayıt tamamlanamadı. Lütfen bilgilerinizi kontrol edin.',
  invalidEmail: 'Geçerli bir e-posta adresi girin.',
  rateLimit: 'Çok fazla istek gönderildi. Yeniden denemeden önce bekleyin.',
  success: 'Çalışma alanı sahibi hesabı oluşturuldu. E-posta adresinize doğrulama bağlantısı gönderildi.',
  network: 'Hesabınızın oluşturulup oluşturulmadığını doğrulayamadık. Tekrar kayıt olmadan önce giriş yapmayı deneyin.',
  creating: 'Oluşturuluyor...',
  creatingLabel: 'Hesap oluşturuluyor',
  strong: 'Güçlü',
  medium: 'Orta',
  weak: 'Zayıf',
};
export function getRegistrationCopy(locale: Locale | string) {
  return normalizeLocale(locale) === 'tr' ? tr : en;
}

const serverMessages: Record<string, [string, string]> = {
  'The request could not be validated.': ['Geçersiz istek.', 'Invalid request.'],
  'Username, email, and password are required.': [
    'Kullanıcı adı, e-posta ve şifre gereklidir.',
    'Username, email, and password are required.',
  ],
  'Password must be at least 8 characters.': [tr.password, en.password],
  'Account name is required.': ['Hesap adı gereklidir.', 'Account name is required.'],
  'This username is already in use.': ['Bu kullanıcı adı zaten kullanılıyor.', 'This username is already in use.'],
  'This email address is already in use.': [
    'Bu e-posta adresi zaten kullanılıyor.',
    'This email address is already in use.',
  ],
};
export function registrationErrorMessage(message: unknown, locale: Locale | string) {
  if (typeof message !== 'string' || !message.trim()) return getRegistrationCopy(locale).failed;
  const pair = Object.prototype.hasOwnProperty.call(serverMessages, message) ? serverMessages[message] : undefined;
  return pair ? pair[normalizeLocale(locale) === 'tr' ? 0 : 1] : getRegistrationCopy(locale).failed;
}

// Stored presentation feedback follows a language change without submitting again.
export function localizeRegistrationFeedback(message: string, locale: Locale | string) {
  const target = getRegistrationCopy(locale);
  for (const key of Object.keys(en) as Array<keyof typeof en>) {
    if (message === en[key] || message === tr[key]) return target[key];
  }
  const pair = Object.values(serverMessages).find(values => values.includes(message));
  return pair ? pair[normalizeLocale(locale) === 'tr' ? 0 : 1] : target.failed;
}
