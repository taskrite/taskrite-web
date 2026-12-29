import React from 'react';
import { translate } from '@/i18n';
import { DAY_BUCKET_KEY, groupByDay } from '../../../utils/chatDates';

/** Items under the headings "today", "yesterday" and so on. */
export function DayGroups<T>({
  items,
  dateOf,
  locale,
  children,
}: {
  items: T[];
  dateOf: (item: T) => string | undefined;
  locale: string;
  children: (item: T) => React.ReactNode;
}) {
  return (
    <>
      {groupByDay(items, dateOf).map(group => (
        <section key={group.bucket} className="chat-shared-group">
          <h5>{translate(locale, DAY_BUCKET_KEY[group.bucket])}</h5>
          <div className="chat-shared-list">{group.items.map(children)}</div>
        </section>
      ))}
    </>
  );
}
