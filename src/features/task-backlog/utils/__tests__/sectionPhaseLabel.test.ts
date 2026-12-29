import type { SprintSection } from '../../types';
import { sectionPhaseLabel } from '../backlogSections';

test.each([
  ['active', 'Current sprint'],
  ['planned', 'Planned sprint'],
  ['completed', 'Past sprint'],
])('a sprint that is %s is labelled "%s"', (status, label) => {
  expect(sectionPhaseLabel({ id: 'sprint-1', status } as SprintSection, 'en')).toBe(label);
});
