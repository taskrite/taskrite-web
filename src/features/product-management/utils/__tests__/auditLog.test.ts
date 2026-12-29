import type { ProductAuditLogDetail } from '../../types';
import { buildAuditLogCopy } from '../auditLogCopy';
import {
  buildAuditDiffs,
  buildAuditEventModel,
  buildAuditMetadataRows,
  eventTone,
  severityTone,
} from '../auditLogEvents';
import { buildAuditQuery, EMPTY_AUDIT_FILTERS, getActiveAuditFilters } from '../auditLogFilters';

const copy = buildAuditLogCopy('en', true);
const event = (fields: Partial<ProductAuditLogDetail>): ProductAuditLogDetail => ({
  id: 1,
  action: 'DepartmentUpdated',
  entityType: 'Department',
  actorUserId: 4,
  actorDisplayName: 'Ada',
  changedFieldCount: 0,
  createdAt: '',
  severity: 'Info',
  isSuccess: true,
  changedFields: [],
  ...fields,
});

test('empty filters are left out of the request', () => {
  const { page, pageSize, sortDirection, ...rest } = buildAuditQuery(EMPTY_AUDIT_FILTERS, '', 2, 25);
  expect({ page, pageSize, sortDirection }).toEqual({ page: 2, pageSize: 25, sortDirection: 'desc' });
  expect(Object.values(rest).every(value => value === undefined)).toBe(true);
  expect(buildAuditQuery({ ...EMPTY_AUDIT_FILTERS, isSuccess: 'false' }, 'ada', 1, 25)).toMatchObject({
    isSuccess: false,
    search: 'ada',
  });
});

test('active filters are listed in toolbar order without the sort direction', () => {
  const filters = { ...EMPTY_AUDIT_FILTERS, dateFrom: '2026-01-01', isSuccess: 'false', search: 'ada' };
  expect(getActiveAuditFilters(filters, copy).map(item => item.key)).toEqual(['search', 'isSuccess', 'dateFrom']);
});

test('an event names its target only when the sentence needs it', () => {
  const names = { entityDisplayName: 'Desk', targetDisplayName: 'Bora' };
  const added = buildAuditEventModel(event({ action: 'DepartmentMemberAdded', ...names }), undefined, copy);
  expect(added).toMatchObject({ icon: 'userPlus', target: 'Bora', department: 'Desk' });
  expect(buildAuditEventModel(event(names), undefined, copy).target).toBeUndefined();
});

test('an action without its own text is built from its code', () => {
  const model = buildAuditEventModel(event({ action: 'GitLabTokenReplaced' }), 'Desk', copy);
  expect(model).toMatchObject({ title: 'Git Lab Token Replaced', icon: 'activity', department: 'Desk' });
  expect(buildAuditEventModel(event({ action: 'DepartmentAdminRemoved' }), '', copy).icon).toBe('userMinus');
});

test('field changes are marked as added, removed or changed', () => {
  const diffs = buildAuditDiffs(
    event({ oldValues: { name: 'Desk', role: 'lead' }, newValues: { name: 'Help desk', description: 'New' } }),
    copy,
  );
  expect(diffs).toEqual([
    { field: 'name', before: 'Desk', after: 'Help desk', type: 'changed' },
    { field: 'role', before: 'lead', after: copy.none, type: 'removed' },
    { field: 'description', before: copy.none, after: 'New', type: 'added' },
  ]);
});

test('a membership event without field values shows the person', () => {
  const target = { targetDisplayName: 'Bora' };
  expect(buildAuditDiffs(event({ action: 'DepartmentMemberRemoved', ...target }), copy)).toEqual([
    { field: copy.target, before: 'Bora', after: copy.none, type: 'removed' },
  ]);
  expect(buildAuditDiffs(event({ action: 'DepartmentMemberAdded' }), copy)).toEqual([]);
});

test('metadata rows skip missing ids and stop after six extra values', () => {
  const metadata = Object.fromEntries(Array.from({ length: 9 }, (_, index) => [`key${index}`, index]));
  expect(buildAuditMetadataRows(event({ metadata }), 'Desk', copy)).toHaveLength(2 + 6);
  expect(buildAuditMetadataRows(event({ departmentId: 7 }), 'Desk', copy)).toContainEqual(['Department ID', '7', true]);
});

test('severity decides the tone before the kind of action', () => {
  expect(eventTone({ severity: 'Critical', action: 'ProductMemberAdded' })).toBe('danger');
  expect(eventTone({ severity: 'Info', action: 'ProductMemberAdded' })).toBe('success');
  expect(eventTone({ severity: 'Info', action: 'ProductUpdated' })).toBeNull();
  expect(severityTone('Warning')).toBe('warning');
});
