import API_URLS from '@/config/apiConfig';
import { localizeDefaultColumnLabel } from '@/features/task-management/utils/board/columnLabels';
import type { Locale } from '@/i18n';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import type { EitherCase } from '@/lib/api/payload';
import type { ProductColumn } from '../types';

export function requestProductColumns(productId: number, signal: AbortSignal): Promise<Response> {
  const url = new URL(API_URLS.productColumns);
  url.searchParams.append('productId', productId.toString());
  return authFetch(url.toString(), { signal });
}

/**
 * Columns only refine labels and "done" detection, so any other failure falls back to none.
 * A denied read still throws: the user must not keep seeing the product.
 */
export async function readProductColumns(response: Response, locale: Locale): Promise<ProductColumn[]> {
  if (response.status === 401 || response.status === 403) await ensureApiSuccess(response, 'sprint.manage');
  const data: unknown = response.ok ? await response.json().catch(() => []) : [];
  if (!Array.isArray(data)) return [];
  return data.map((column: EitherCase<ProductColumn>) => ({
    id: (column.Id || column.id) as number,
    columnName: column.ColumnName || column.columnName || '',
    columnLabel: localizeDefaultColumnLabel(column.ColumnLabel || column.columnLabel || '', locale),
    status: (column.Status || column.status || 'todo') as ProductColumn['status'],
  }));
}
