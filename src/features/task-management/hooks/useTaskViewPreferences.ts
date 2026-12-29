import { useEffect, useState } from 'react';
import type { OptionalTaskListField, TaskListGroupBy } from '../components/views/TaskListView';
import type { TaskBoardDensity, TaskCardDisplaySettings } from '../types';
import {
  getDefaultTaskCardDisplaySettings,
  normalizeTaskBoardDensity,
  parseTaskCardDisplaySettings,
} from '../utils/board/boardDisplayPreferences';

const DENSITY_KEY = 'taskrite.taskBoardDensity';
const CARD_SETTINGS_KEY = 'taskrite.taskCardDisplaySettings';
const DEFAULT_DENSITY: TaskBoardDensity = 'compact';

const readStoredDensity = (): TaskBoardDensity => {
  if (typeof window === 'undefined') return DEFAULT_DENSITY;
  const stored = window.localStorage.getItem(DENSITY_KEY);
  return stored ? normalizeTaskBoardDensity(stored) : DEFAULT_DENSITY;
};

const readStoredCardSettings = (): TaskCardDisplaySettings =>
  typeof window === 'undefined'
    ? getDefaultTaskCardDisplaySettings(DEFAULT_DENSITY)
    : parseTaskCardDisplaySettings(readStoredDensity(), window.localStorage.getItem(CARD_SETTINGS_KEY));

/** Card density and the fields shown on a card, remembered on this device. */
export function useTaskCardPreferences() {
  const [density, setDensity] = useState(readStoredDensity);
  const [cardDisplaySettings, setCardDisplaySettings] = useState(readStoredCardSettings);

  useEffect(() => {
    window.localStorage.setItem(DENSITY_KEY, density);
  }, [density]);

  useEffect(() => {
    window.localStorage.setItem(CARD_SETTINGS_KEY, JSON.stringify(cardDisplaySettings));
  }, [cardDisplaySettings]);

  return { density, setDensity, cardDisplaySettings, setCardDisplaySettings };
}

/** Grouping and hidden columns of the list view; hidden columns apply only to the user and product they were set for. */
export function useTaskListPreferences(scope: string) {
  const [fieldPreferences, setFieldPreferences] = useState<{ scope: string; hidden: OptionalTaskListField[] }>({
    scope,
    hidden: [],
  });
  const [groupBy, setGroupBy] = useState<TaskListGroupBy>('column');
  return {
    groupBy,
    setGroupBy,
    hiddenFields: fieldPreferences.scope === scope ? fieldPreferences.hidden : [],
    setHiddenFields: (hidden: OptionalTaskListField[]) => setFieldPreferences({ scope, hidden }),
  };
}
