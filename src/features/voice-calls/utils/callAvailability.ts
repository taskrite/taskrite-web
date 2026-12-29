import type { CallAvailability } from '../types';

export function availabilityMessage(reason: string, english = false): string {
  const messages: Record<string, [string, string]> = {
    manually_disabled: [
      'Görüşme özelliği yönetici tarafından kapatıldı.',
      'Calling has been disabled by an administrator.',
    ],
    quota_exceeded: [
      'Aylık ücretsiz görüşme kotasına ulaşıldı. Görüşmeler geçici olarak kapalı.',
      'The monthly free calling quota has been reached. Calling is temporarily disabled.',
    ],
    telemetry_unavailable: [
      'Görüşme hizmeti geçici olarak kullanılamıyor. Kullanım bilgileri doğrulanıyor.',
      'Calling is temporarily unavailable while usage is being verified.',
    ],
    service_unavailable: ['Görüşme hizmeti geçici olarak kullanılamıyor.', 'Calling is temporarily unavailable.'],
  };
  return (messages[reason] ?? messages.service_unavailable)[english ? 1 : 0];
}
export function readAvailability(value: unknown): CallAvailability | null {
  if (!value || typeof value !== 'object') return null;
  const state = value as CallAvailability;
  if (
    typeof state.enabled !== 'boolean' ||
    !['Available', 'Warning', 'Blocked', 'TelemetryUnavailable', 'ManuallyDisabled'].includes(state.status) ||
    typeof state.reason !== 'string' ||
    !Number.isSafeInteger(state.version) ||
    state.version < 1
  )
    return null;
  if (state.enabled !== ['Available', 'Warning'].includes(state.status)) return null;
  const reasons: Record<string, string[]> = {
    Available: [''],
    Warning: [''],
    Blocked: ['quota_exceeded'],
    TelemetryUnavailable: ['telemetry_unavailable', 'service_unavailable'],
    ManuallyDisabled: ['manually_disabled'],
  };
  if (!reasons[state.status].includes(state.reason)) return null;
  return state;
}
export function safeCallError(error: unknown, fallback: string): string {
  const text = error instanceof Error ? error.message : '';
  const reason = text.match(
    /CALL_UNAVAILABLE:(manually_disabled|quota_exceeded|telemetry_unavailable|service_unavailable)/,
  )?.[1];
  return reason ? availabilityMessage(reason) : fallback;
}

const callPresentation = new Map<string, readonly [string, string]>([
  [
    'Kişi tekrar çağrılamadı. Biraz sonra yeniden deneyin.',
    ['Kişi tekrar çağrılamadı. Biraz sonra yeniden deneyin.', 'Could not ring this person again. Try again shortly.'],
  ],
  [
    'Mikrofon izni verilmedi. Tarayıcı izinlerini kontrol edin.',
    [
      'Mikrofon izni verilmedi. Tarayıcı izinlerini kontrol edin.',
      'Microphone access was denied. Check your browser permissions.',
    ],
  ],
  [
    'Mikrofona erişilemedi. Tarayıcı izinlerini ve ses aygıtını kontrol edin.',
    [
      'Mikrofona erişilemedi. Tarayıcı izinlerini ve ses aygıtını kontrol edin.',
      'Could not use the microphone. Check your browser permissions and audio device.',
    ],
  ],
  ['Mikrofon bağlantısı kesildi.', ['Mikrofon bağlantısı kesildi.', 'The microphone was disconnected.']],
  [
    'Mikrofon bağlantısı kesildi. Tekrar katılabilirsiniz.',
    [
      'Mikrofon bağlantısı kesildi. Tekrar katılabilirsiniz.',
      'The microphone was disconnected. You can rejoin the call.',
    ],
  ],
  [
    'Mikrofon değiştirilemedi. Mevcut aygıt korunuyor.',
    [
      'Mikrofon değiştirilemedi. Mevcut aygıt korunuyor.',
      'Could not switch microphones. Your current device is still in use.',
    ],
  ],
  [
    'Kamera izni verilmedi. Sesli görüşme devam ediyor.',
    ['Kamera izni verilmedi. Sesli görüşme devam ediyor.', 'Camera access was denied. The voice call is still active.'],
  ],
  [
    'Kamera bulunamadı. Sesli görüşme devam ediyor.',
    ['Kamera bulunamadı. Sesli görüşme devam ediyor.', 'No camera was found. The voice call is still active.'],
  ],
  [
    'Kamera başka bir uygulama tarafından kullanılıyor olabilir. Sesli görüşme devam ediyor.',
    [
      'Kamera başka bir uygulama tarafından kullanılıyor olabilir. Sesli görüşme devam ediyor.',
      'Another app may be using the camera. The voice call is still active.',
    ],
  ],
  [
    'Kamera açılamadı. Sesli görüşme devam ediyor.',
    ['Kamera açılamadı. Sesli görüşme devam ediyor.', 'Could not turn on the camera. The voice call is still active.'],
  ],
  ['Ekran paylaşımı başlatılamadı.', ['Ekran paylaşımı başlatılamadı.', 'Could not start screen sharing.']],
  [
    'Bu tarayıcı ekran paylaşımını desteklemiyor.',
    ['Bu tarayıcı ekran paylaşımını desteklemiyor.', 'This browser does not support screen sharing.'],
  ],
  [
    'Ekran paylaşımı iptal edildi. Sesli görüşme devam ediyor.',
    [
      'Ekran paylaşımı iptal edildi. Sesli görüşme devam ediyor.',
      'Screen sharing was cancelled. The voice call is still active.',
    ],
  ],
  [
    'Ekran paylaşılamadı. Sesli görüşme devam ediyor.',
    ['Ekran paylaşılamadı. Sesli görüşme devam ediyor.', 'Could not share the screen. The voice call is still active.'],
  ],
  [
    'Bağlantı kesildi. Görüşmeye tekrar katılabilirsiniz.',
    ['Bağlantı kesildi. Görüşmeye tekrar katılabilirsiniz.', 'The connection dropped. You can rejoin the call.'],
  ],
  ['Görüşmeye yeniden katılın.', ['Görüşmeye yeniden katılın.', 'Rejoin the call to reconnect.']],
  [
    'Bir katılımcıya görüntü gönderilemedi. Sesli görüşme devam ediyor.',
    [
      'Bir katılımcıya görüntü gönderilemedi. Sesli görüşme devam ediyor.',
      'Video could not reach a participant. The voice call is still active.',
    ],
  ],
  [
    'Ayrılma isteği iletilemedi. Oturum bağlantı süresi sonunda kapanacak.',
    [
      'Ayrılma isteği iletilemedi. Oturum bağlantı süresi sonunda kapanacak.',
      'Could not confirm that you left. The call will close when the connection expires.',
    ],
  ],
  [
    'Arama başka bir sekmede yanıtlanmış veya sona ermiş olabilir.',
    [
      'Arama başka bir sekmede yanıtlanmış veya sona ermiş olabilir.',
      'The call may have ended or been answered in another tab.',
    ],
  ],
  [
    'Sesli arama için HTTPS ve WebRTC destekleyen bir tarayıcı gerekir.',
    [
      'Görüşme için güvenli bağlantı ve desteklenen bir tarayıcı gerekir.',
      'Calling requires a secure connection and a supported browser.',
    ],
  ],
  [
    'Sesli görüşme için HTTPS ve WebRTC destekleyen bir tarayıcı gerekir.',
    [
      'Görüşme için güvenli bağlantı ve desteklenen bir tarayıcı gerekir.',
      'Calling requires a secure connection and a supported browser.',
    ],
  ],
  [
    'Medya aygıtları listelenemedi.',
    ['Ses ve görüntü aygıtları yüklenemedi.', 'Could not load audio and video devices.'],
  ],
  [
    'TURN bağlantısı yeniden kurulamadı.',
    [
      'Görüşme bağlantısı yeniden kurulamadı. Yeniden aramayı deneyin.',
      'Could not reconnect the call. Try calling again.',
    ],
  ],
  [
    'Bağlantı yeniden kurulamadı.',
    [
      'Görüşme bağlantısı yeniden kurulamadı. Yeniden aramayı deneyin.',
      'Could not reconnect the call. Try calling again.',
    ],
  ],
]);

export function callErrorMessage(message: string | null | undefined, english: boolean): string | undefined {
  if (!message) return;
  for (const reason of ['manually_disabled', 'quota_exceeded', 'telemetry_unavailable', 'service_unavailable']) {
    if (message === availabilityMessage(reason)) return availabilityMessage(reason, english);
  }
  return (
    callPresentation.get(message)?.[english ? 1 : 0] ??
    (english
      ? 'Could not complete the call action. Please try again.'
      : 'Görüşme işlemi tamamlanamadı. Lütfen tekrar deneyin.')
  );
}
