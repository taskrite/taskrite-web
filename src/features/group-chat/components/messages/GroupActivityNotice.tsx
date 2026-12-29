import { translate } from '@/i18n';
import { formatClockTime } from '../../utils/chatDates';
import {
  formatCallHeadline,
  formatCallShared,
  formatGroupActivity,
  type GroupActivity,
} from '../../utils/messages/groupActivity';

/** A system notice in the timeline: a rename, a new member, a finished call. */
export function GroupActivityNotice({
  activity,
  sentAt,
  locale,
}: {
  activity: GroupActivity;
  sentAt: string;
  locale: string;
}) {
  const time = formatClockTime(sentAt, locale.startsWith('tr') ? 'tr-TR' : 'en-GB');
  if (activity.action === 'call_ended') {
    const shared = formatCallShared(activity, locale);
    // A finished group call reads as a compact card in the timeline rather than a one-line notice.
    return (
      <div
        className="mx-auto my-1 flex max-w-[min(100%,420px)] items-start gap-3 rounded-lg border border-tr-border-default bg-tr-bg-surface px-3 py-2 text-left text-xs text-tr-text-secondary"
        role="note"
        aria-label={formatGroupActivity(activity, locale)}
      >
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tr-bg-surface-muted text-tr-text-secondary"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path
              strokeLinejoin="round"
              d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"
            />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-tr-text-primary">{formatCallHeadline(activity, locale)}</span>
          {shared && (
            <span className="block break-words [overflow-wrap:anywhere]">
              {translate(locale, 'chatConversation.callShared', { items: shared })}
            </span>
          )}
        </span>
        <time dateTime={sentAt} className="shrink-0 whitespace-nowrap text-[11px] opacity-60">
          {time}
        </time>
      </div>
    );
  }
  return (
    <div className="mx-auto flex max-w-full items-start justify-center gap-2 px-3 py-2 text-center text-[11px] leading-5 text-tr-text-tertiary">
      <svg
        aria-hidden="true"
        className="mt-1 h-3.5 w-3.5 shrink-0 opacity-70"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" d="M12 11v6m0-10v.1" />
      </svg>
      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
        {formatGroupActivity(activity, locale)}{' '}
        <time dateTime={sentAt} className="ml-1 whitespace-nowrap text-[11px] opacity-60">
          {time}
        </time>
      </span>
    </div>
  );
}
