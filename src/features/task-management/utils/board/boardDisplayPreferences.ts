import type { TaskBoardDensity, TaskCardDisplaySettings, TaskCardMetadataKey } from '../../types';

export const TASK_CARD_METADATA_KEYS: TaskCardMetadataKey[] = [
  'description',
  'priority',
  'dueDate',
  'storyPoints',
  'assignee',
  'subtasks',
  'comments',
];

export const TASK_CARD_METADATA_LABELS: Record<TaskCardMetadataKey, { en: string; tr: string }> = {
  description: { en: 'Description', tr: 'Açıklama' },
  priority: { en: 'Priority', tr: 'Öncelik' },
  dueDate: { en: 'Due date', tr: 'Teslim tarihi' },
  storyPoints: { en: 'Story points', tr: 'Story point' },
  assignee: { en: 'Assignee', tr: 'Sorumlu' },
  subtasks: { en: 'Subtasks', tr: 'Alt görevler' },
  comments: { en: 'Comments', tr: 'Yorumlar' },
};

export function getDefaultTaskCardDisplaySettings(density: TaskBoardDensity): TaskCardDisplaySettings {
  if (density === 'compact') {
    return {
      description: false,
      priority: true,
      dueDate: true,
      storyPoints: true,
      assignee: true,
      subtasks: false,
      comments: false,
    };
  }

  return {
    description: false,
    priority: true,
    dueDate: true,
    storyPoints: true,
    assignee: true,
    subtasks: true,
    comments: false,
  };
}

export function normalizeTaskBoardDensity(value: unknown): TaskBoardDensity {
  return value === 'compact' ? 'compact' : 'comfortable';
}

export function mergeTaskCardDisplaySettings(
  density: TaskBoardDensity,
  stored?: Partial<Record<TaskCardMetadataKey, unknown>> | null,
): TaskCardDisplaySettings {
  const defaults = getDefaultTaskCardDisplaySettings(density);
  if (!stored || typeof stored !== 'object') return defaults;

  return TASK_CARD_METADATA_KEYS.reduce<TaskCardDisplaySettings>(
    (settings, key) => {
      settings[key] = typeof stored[key] === 'boolean' ? Boolean(stored[key]) : defaults[key];
      return settings;
    },
    { ...defaults },
  );
}

export function parseTaskCardDisplaySettings(density: TaskBoardDensity, raw: string | null): TaskCardDisplaySettings {
  if (!raw) return getDefaultTaskCardDisplaySettings(density);

  try {
    return mergeTaskCardDisplaySettings(density, JSON.parse(raw));
  } catch {
    return getDefaultTaskCardDisplaySettings(density);
  }
}
