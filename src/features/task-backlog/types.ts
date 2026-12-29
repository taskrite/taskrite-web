import type { SprintItem } from '@/features/task-management';

/** One planning bucket: the backlog itself or a sprint. */
export type SprintSection = {
  id: string;
  sprintId: number | null;
  title: string;
  subtitle: string;
  status: string;
  sprint?: SprintItem;
};

/** The part of a board column the planner needs to interpret a task's workflow status. */
export type ProductColumn = {
  id: number;
  columnName: string;
  columnLabel: string;
  status: 'todo' | 'inprogress' | 'review' | 'done';
};
