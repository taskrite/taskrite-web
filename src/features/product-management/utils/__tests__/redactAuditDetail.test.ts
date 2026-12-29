import { redactAuditDetail } from '../redactAuditDetail';
import type { ProductAuditLogDetail } from '../../types';

test('masks nested audit credentials while preserving the recorded event and safe diff values', () => {
  const data: ProductAuditLogDetail = {
    id: 1,
    action: 'GitLabConnectionUpdated',
    entityType: 'GitLabConnection',
    actorUserId: 1,
    actorDisplayName: 'Ada',
    changedFields: ['enabled', 'personal_access_token'],
    changedFieldCount: 2,
    createdAt: '2026-11-20T17:00:00Z',
    severity: 'Info',
    isSuccess: true,
    correlationId: 'fixture-1',
    oldValues: { enabled: false, personal_access_token: 'old-fixture-secret' },
    newValues: { enabled: true, nested: [{ 'x-api-key': 'new-fixture-secret' }] },
    failureReason: 'Connection rejected Bearer fixture-value',
  };
  const redacted = redactAuditDetail(data);
  expect(redacted).toMatchObject({
    correlationId: 'fixture-1',
    oldValues: { enabled: false },
    newValues: { enabled: true },
  });
  expect(JSON.stringify(redacted)).not.toMatch(/old-fixture-secret|new-fixture-secret|fixture-value/);
});
