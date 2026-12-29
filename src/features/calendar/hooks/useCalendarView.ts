import React from 'react';
import type { CalendarViewMode } from '../types';

// Same boundary as workspace.css @media(max-width:767px).
const subscribe = (notify: () => void) => {
  window.addEventListener('resize', notify);
  return () => window.removeEventListener('resize', notify);
};
const mobileSnapshot = () => window.innerWidth < 768;
function calendarView(value: string | null, fallback: CalendarViewMode): CalendarViewMode {
  return value === 'month' || value === 'week' || value === 'day' || value === 'agenda' ? value : fallback;
}
const preferenceKey = (mobile: boolean) => `calendar.view.${mobile ? 'mobile' : 'desktop'}`;
function savedView(mobile: boolean, fallback: CalendarViewMode) {
  try {
    return calendarView(window.localStorage.getItem(preferenceKey(mobile)), fallback);
  } catch {
    return fallback;
  }
}
export function useCalendarView(params: URLSearchParams) {
  const mobile = React.useSyncExternalStore(subscribe, mobileSnapshot, () => false);
  const [desktopView, setDesktop] = React.useState(() => calendarView(params.get('view'), savedView(false, 'month')));
  const [mobileView, setMobile] = React.useState(() =>
    calendarView(params.get('mobileView'), savedView(true, 'agenda')),
  );
  const setView = React.useCallback(
    (view: CalendarViewMode) => {
      if (mobile) setMobile(view);
      else setDesktop(view);
      try {
        window.localStorage.setItem(preferenceKey(mobile), view);
      } catch {
        /* Storage may be unavailable in private browsing. */
      }
    },
    [mobile],
  );
  return { view: mobile ? mobileView : desktopView, setView, desktopView, mobileView };
}
