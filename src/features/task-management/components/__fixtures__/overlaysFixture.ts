import type { Task } from '../../types';
import type { TaskManagementOverlaysProps } from '../TaskManagementOverlays';

type OverlaysFixture = Partial<Omit<TaskManagementOverlaysProps, 'selectedTask'>> & {
  selectedTask?: Partial<Task> | null;
};

/** Overlay props that name only what a test shows; every dialog that is not mentioned stays closed. */
export const overlaysFixture = <Fixture extends OverlaysFixture>(props: Fixture) =>
  props as Fixture & TaskManagementOverlaysProps;
