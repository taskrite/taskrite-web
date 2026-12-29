import React from 'react';
import { useLocation } from 'react-router-dom';
import type { SprintItem } from '@/features/task-management';
import type { SprintSection } from '../types';
import type { BacklogQueryState } from '../utils/backlogNavigationState';
import { BACKLOG_SECTION_ID } from '../utils/backlogSections';

/** The section named by the view, falling back to the backlog when the product has no such section. */
export function useSelectedSection({
  productId,
  view,
  sections,
  sectionsReady,
  activeSprint,
  showSection,
}: {
  productId: number | null;
  view: BacklogQueryState;
  /** Never empty: the backlog is always the first section. */
  sections: SprintSection[];
  sectionsReady: boolean;
  activeSprint: SprintItem | null;
  showSection: (sectionId: string) => void;
}): SprintSection {
  const location = useLocation();
  const { tab, section: selectedId } = view;

  React.useEffect(() => {
    if (sectionsReady && !sections.some(section => section.id === selectedId)) showSection(sections[0].id);
  }, [sections, sectionsReady, selectedId, showSection]);

  // Analytics open on the active sprint, not the (often empty) backlog, unless a link chose the scope.
  const insightsScopeApplied = React.useRef<number | null>(null);
  React.useEffect(() => {
    if (tab !== 'insights' || !productId || insightsScopeApplied.current === productId || !activeSprint) return;
    insightsScopeApplied.current = productId;
    if (new URLSearchParams(location.search).has('section') || selectedId !== BACKLOG_SECTION_ID) return;
    const activeSection = sections.find(section => section.sprintId === activeSprint.id);
    if (activeSection) showSection(activeSection.id);
  }, [activeSprint, location.search, productId, sections, selectedId, showSection, tab]);

  return React.useMemo(
    () => sections.find(section => section.id === selectedId) ?? sections[0],
    [sections, selectedId],
  );
}
