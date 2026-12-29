import { translate } from '@/i18n';

/** Polls are switched off; messages that still carry one say so. */
export function PollDisabledEmbed({ locale }: { locale: string }) {
  return (
    <div className="my-2 rounded-md border px-4 py-3 text-sm border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
      {translate(locale, 'ui.messageEmbeds.pollSharingTemporarilyDisabled')}
    </div>
  );
}
