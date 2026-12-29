import { buildSprintMarkers } from '../sprintMarkers';

it('marks sprint start and end days and skips missing or malformed dates', () => {
  const markers = buildSprintMarkers(
    [
      { id: 2, name: 'Sprint 2', status: 'active', startDate: '2026-12-04', endDate: '2026-12-17T00:00:00' },
      { id: 3, name: 'Sprint 3', startDate: null, endDate: 'soon' },
    ],
    'tr',
  );
  expect(Object.keys(markers).sort()).toEqual(['2026-12-04', '2026-12-17']);
  expect(markers['2026-12-04']).toEqual([{ id: 2, kind: 'start', status: 'active', label: 'Sprint 2 başlıyor' }]);
  expect(markers['2026-12-17'][0]).toMatchObject({ kind: 'end', label: 'Sprint 2 bitiyor' });
});

it('notes open sprints whose dates overlap, ignoring completed ones', () => {
  const markers = buildSprintMarkers(
    [
      { id: 2, name: 'Sprint 2', status: 'active', startDate: '2026-12-01', endDate: '2026-12-14' },
      { id: 3, name: 'Sprint 3', status: 'planned', startDate: '2026-12-10', endDate: '2026-12-24' },
      { id: 1, name: 'Sprint 1', status: 'completed', startDate: '2026-11-20', endDate: '2026-12-02' },
    ],
    'tr',
  );
  expect(markers['2026-12-01'][0].overlapNote).toBe('Sprint 3 ile çakışıyor');
  expect(markers['2026-12-24'][0].overlapNote).toBe('Sprint 2 ile çakışıyor');
  expect(markers['2026-11-20'][0].overlapNote).toBeUndefined();
});
