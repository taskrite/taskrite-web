export function emailDeliveryMessage(kind: 'registration' | 'invitation', status: unknown, locale: string) {
  const saved =
    kind === 'registration'
      ? translate(locale, 'ui.emailDeliveryMessage.accountWasCreated')
      : translate(locale, 'ui.emailDeliveryMessage.invitationWasSaved');
  if (status === 'sent')
    return {
      message: `${saved} ${translate(locale, 'ui.emailDeliveryMessage.emailProviderAcceptedSend')}`,
      tone: 'success' as const,
    };
  if (kind === 'invitation' && status === 'queued')
    return {
      message: `${saved} ${translate(locale, 'ui.emailDeliveryMessage.emailQueuedSending')}`,
      tone: 'info' as const,
    };
  if (status === 'failed')
    return {
      message: `${saved} ${translate(locale, 'ui.emailDeliveryMessage.emailCouldNotSent')}`,
      tone: 'warning' as const,
    };
  return {
    message: `${saved} ${translate(locale, 'ui.emailDeliveryMessage.emailDeliveryPending')}`,
    tone: 'info' as const,
  };
}
import { translate } from '@/i18n';
