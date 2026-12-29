export type BulkMoveProgress = { total: number; successful: number; failed: number; pending: number };

/** Each task has its own API transaction; continue after failures and report the actual outcome. */
export async function runBulkSprintMoves<T>(
  items: T[],
  update: (item: T) => Promise<void>,
  onProgress: (progress: BulkMoveProgress) => void,
): Promise<{ progress: BulkMoveProgress; failures: { item: T; error: unknown }[] }> {
  const progress = { total: items.length, successful: 0, failed: 0, pending: items.length };
  const failures: { item: T; error: unknown }[] = [];
  onProgress({ ...progress });
  for (const item of items) {
    try {
      await update(item);
      progress.successful += 1;
    } catch (error) {
      progress.failed += 1;
      failures.push({ item, error });
    }
    progress.pending -= 1;
    onProgress({ ...progress });
  }
  return { progress, failures };
}

export const formatBulkResult = ({ total, successful, failed }: BulkMoveProgress, locale: string) =>
  locale.startsWith('tr')
    ? `${total} seçildi: ${successful} başarılı, ${failed} başarısız.`
    : `${total} selected: ${successful} successful, ${failed} failed.`;

export const formatBulkProgress = ({ total, successful, failed, pending }: BulkMoveProgress, locale: string) =>
  locale.startsWith('tr')
    ? `${total} seçildi · ${successful} başarılı · ${failed} başarısız · ${pending} bekliyor`
    : `${total} selected · ${successful} successful · ${failed} failed · ${pending} pending`;
