import type React from 'react';
import type { TaskDetailDrawerProps } from '../detail/TaskDetailDrawer';

export type PlanningProps = Pick<TaskDetailDrawerProps, 'selectedTask' | 'locale' | 'onSavePlanning'>;
export type PlanningChanges = Parameters<NonNullable<PlanningProps['onSavePlanning']>>[0];

/** What the properties inspector lends to the planning fields it hosts. */
export type InspectorFieldProps = PlanningProps & {
  inputClassName: string;
  Row: (props: { label: string; children: React.ReactNode }) => React.ReactElement;
  /** Runs a save; the inspector is locked and shows an error for all of its fields. */
  onMutate: (action: () => Promise<void>) => void;
};
