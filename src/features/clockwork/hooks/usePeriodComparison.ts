import React from 'react';
import type { TimeEntry } from '../types';
import { filterClockworkEntries } from '../utils/model';
import { hoursPerMember, periodTotals } from '../utils/summary';
import { usePreviousPeriodEntries } from './usePreviousPeriodEntries';

type EntryFilter = Parameters<typeof filterClockworkEntries>[1];

/** Totals of the previous period under the same filters; both are null while there is nothing to compare with. */
export function usePeriodComparison(request: Parameters<typeof usePreviousPeriodEntries>[0], filter: EntryFilter) {
  const previousEntries = usePreviousPeriodEntries(request);
  return React.useMemo(() => {
    if (!previousEntries) return { totals: null, memberHours: null };
    const visible: TimeEntry[] = filterClockworkEntries(previousEntries, filter);
    return { totals: periodTotals(visible), memberHours: hoursPerMember(visible) };
  }, [filter, previousEntries]);
}
