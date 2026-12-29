import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { translate } from '@/i18n';
import { fetchSprintHistory } from '../api/sprintPlanningApi';
import { suggestSprintCapacity } from '../utils/capacitySuggestion';

/** Under the capacity field: a velocity-based figure the planner can apply with one click. Silent without history. */
export function SprintCapacityHint({
  productId,
  startDate,
  endDate,
  currentValue,
  locale,
  onApply,
}: {
  productId: number;
  startDate?: string;
  endDate?: string;
  currentValue: string;
  locale: 'tr' | 'en';
  onApply: (points: number) => void;
}) {
  const query = useQuery({
    queryKey: ['task-backlog', 'product', productId, 'capacity-suggestion'] as const,
    queryFn: ({ signal }) => fetchSprintHistory(productId, 1, signal),
    retry: false,
    staleTime: 60_000,
  });
  const suggestion = query.data ? suggestSprintCapacity(query.data.items, startDate, endDate) : null;
  if (!suggestion) return null;
  const applied = currentValue.trim() !== '' && Number(currentValue) === suggestion.points;
  const text = translate(locale, suggestion.scaled ? 'ui.sprintCapacityHint.scaled' : 'ui.sprintCapacityHint.plain', {
    points: suggestion.points,
    count: suggestion.basedOn,
    velocity: Math.round(suggestion.averageVelocity * 10) / 10,
  });
  return (
    <p className="sprint-capacity-hint" data-testid="sprint-capacity-hint">
      <span>{text}</span>
      {!applied && (
        <button type="button" className="sprint-capacity-apply" onClick={() => onApply(suggestion.points)}>
          {translate(locale, 'ui.sprintCapacityHint.apply')}
        </button>
      )}
    </p>
  );
}
