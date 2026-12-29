import type { ProductAuditLogDetail, ProductAuditLogQuery, ProductAuditLogResult } from '../types';
import {
  fetchDepartmentAuditLogDetailResponse,
  fetchDepartmentAuditLogsResponse,
  fetchProductAuditLogDetailResponse,
  fetchProductAuditLogsResponse,
} from './productManagementApi';

export class AuditAccessDeniedError extends Error {}

/** `departmentId` is null for the history of the whole product. */
type AuditTarget = { productId: number; departmentId: number | null };

async function readAuditResponse<T>(response: Response): Promise<T> {
  if (response.status === 401 || response.status === 403) throw new AuditAccessDeniedError();
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

export async function fetchAuditLogs({ productId, departmentId }: AuditTarget, query: ProductAuditLogQuery) {
  return readAuditResponse<ProductAuditLogResult>(
    departmentId === null
      ? await fetchProductAuditLogsResponse(productId, query)
      : await fetchDepartmentAuditLogsResponse(productId, departmentId, query),
  );
}

export async function fetchAuditLogDetail({ productId, departmentId }: AuditTarget, auditLogId: number) {
  return readAuditResponse<ProductAuditLogDetail>(
    departmentId === null
      ? await fetchProductAuditLogDetailResponse(productId, auditLogId)
      : await fetchDepartmentAuditLogDetailResponse(productId, departmentId, auditLogId),
  );
}
