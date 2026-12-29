import React from 'react';
import type { TimeEntry } from '../types';
import { buildTimesheetModel, type ClockworkTimesheetRow } from '../utils/model';
import type { ClockworkUserFilterOption } from '../utils/presentation';
import { countHiddenRoleWorklogs } from '../utils/summary';

const NO_ROWS: ClockworkTimesheetRow[] = [];

/** One row per person for the week; empty while another tab is open. */
export function useTimesheet({
  enabled,
  entries,
  weekDays,
  members,
  userId,
  search,
}: {
  enabled: boolean;
  entries: TimeEntry[];
  weekDays: Date[];
  members: ClockworkUserFilterOption[];
  userId: number | null;
  search: string;
}) {
  const rows = React.useMemo(
    () => (enabled ? buildTimesheetModel(entries, weekDays, members, { userId, search }) : NO_ROWS),
    [enabled, entries, members, search, userId, weekDays],
  );
  const rowEntries = React.useMemo(() => rows.flatMap(row => row.entries), [rows]);
  const hiddenRoleWorklogs = React.useMemo(
    () => (enabled ? countHiddenRoleWorklogs(entries, members, weekDays) : 0),
    [enabled, entries, members, weekDays],
  );
  return { rows, entries: rowEntries, hiddenRoleWorklogs };
}
