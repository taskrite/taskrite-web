import React from 'react';
import type { SetURLSearchParams } from 'react-router-dom';
import type { CalendarTab, CalendarViewMode } from '../types';
import { writePlannerFilters, type PlannerFilters } from '../utils/plannerFilters';

type UrlOptions = {
  searchParams: URLSearchParams;
  setSearchParams: SetURLSearchParams;
  productId: number | null;
};

/** Keeps tab, view and filters in the URL so the page can be reloaded and shared. */
export function useCalendarUrlSync({
  searchParams,
  setSearchParams,
  productId,
  tab,
  desktopView,
  mobileView,
  filters,
}: UrlOptions & {
  tab: CalendarTab;
  desktopView: CalendarViewMode;
  mobileView: CalendarViewMode;
  filters: PlannerFilters;
}) {
  React.useEffect(() => {
    const nextParams = new URLSearchParams(searchParams);
    // A deep link requests one opening. A subsequent workspace mount must not replay it.
    if (productId) nextParams.delete('eventId');
    nextParams.set('tab', tab);
    nextParams.set('view', desktopView);
    nextParams.set('mobileView', mobileView);
    writePlannerFilters(nextParams, filters);

    if (searchParams.toString() !== nextParams.toString()) setSearchParams(nextParams, { replace: true });
  }, [productId, filters, searchParams, setSearchParams, tab, desktopView, mobileView]);
}

/** `?newEvent=1` (command center "schedule a meeting") opens the create dialog once, then clears itself. */
export function useNewEventLink({ searchParams, setSearchParams, productId }: UrlOptions, openNew: () => void) {
  React.useEffect(() => {
    if (searchParams.get('newEvent') !== '1' || !productId) return;
    const next = new URLSearchParams(searchParams);
    next.delete('newEvent');
    setSearchParams(next, { replace: true });
    openNew();
  }, [searchParams, setSearchParams, productId, openNew]);
}

/** `?eventId=12` opens that event once, unless the link belongs to another product. */
export function useEventLink(
  { searchParams, productId }: Pick<UrlOptions, 'searchParams' | 'productId'>,
  openLinkedEvent: (eventId: number) => void,
) {
  const openedEventId = React.useRef<number | null>(null);
  React.useEffect(() => {
    const eventId = Number(searchParams.get('eventId') || 0);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      openedEventId.current = null;
      return;
    }
    if (!productId || openedEventId.current === eventId) return;
    const linkedProductId = searchParams.get('productId');
    if (linkedProductId !== null && Number(linkedProductId) !== productId) return;

    openedEventId.current = eventId;
    openLinkedEvent(eventId);
  }, [productId, openLinkedEvent, searchParams]);
}
