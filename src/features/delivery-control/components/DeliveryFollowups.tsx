import React from 'react';
import { getT } from '@/i18n';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { deliveryDate } from '../utils/riskModel';
import { DeliveryFollowup, fetchFollowups, FollowupApiError, mutateFollowup } from '../api/deliveryControlApi';
import { createOperationId, followupErrorKey } from '../utils/followupOperation';

export const DELIVERY_UPDATED_EVENT = 'taskrite:delivery-updated';

export default function DeliveryFollowups({
  productId,
  workType,
  workId,
  userId,
  enabled,
  allowRequest = false,
  hideWhenEmpty = false,
  locale = 'en',
  theme = 'light',
}: {
  productId: number | null | undefined;
  workType: 'Task' | 'Ticket';
  workId: number;
  userId: number | null | undefined;
  enabled?: boolean;
  allowRequest?: boolean;
  /** Render nothing while there are no follow-ups and nothing to do (no request button, no error). */
  hideWhenEmpty?: boolean;
  locale?: 'tr' | 'en';
  theme?: 'light' | 'dark';
}) {
  const t = React.useMemo(() => getT(locale), [locale]);
  const styles = getWorkspaceStyles(theme);
  const [rows, setRows] = React.useState<DeliveryFollowup[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [available, setAvailable] = React.useState(enabled !== false);
  const [answer, setAnswer] = React.useState('');
  const retryIdentity = React.useRef<{ key: string; id: string } | null>(null);
  const scope = `${productId}:${workType}:${workId}:${userId}`;
  const currentScope = React.useRef(scope);
  const generation = React.useRef(0);
  React.useLayoutEffect(() => {
    currentScope.current = scope;
    setRows([]);
    setError('');
    setAnswer('');
    setBusy(false);
    retryIdentity.current = null;
    return () => {
      currentScope.current = '';
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      generation.current++;
    };
  }, [scope]);
  const load = React.useCallback(
    async (signal?: AbortSignal) => {
      const token = ++generation.current;
      if (!productId || enabled === false) {
        setAvailable(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const result = await fetchFollowups(productId, workType, workId, signal);
        if (currentScope.current === scope && token === generation.current && !signal?.aborted) {
          setRows(result);
          setAvailable(true);
        }
      } catch (err) {
        if (currentScope.current !== scope || token !== generation.current || signal?.aborted) return;
        if (err instanceof FollowupApiError && err.status === 503) setAvailable(false);
        else {
          setRows([]);
          setError(t('deliveryWorkspace.followupError'));
        }
      } finally {
        if (currentScope.current === scope && token === generation.current && !signal?.aborted) setLoading(false);
      }
    },
    [enabled, productId, workType, workId, scope, t],
  );
  React.useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const act = async (action: 'request' | 'remind' | 'cancel' | 'answer', row?: DeliveryFollowup) => {
    if (!productId || busy) return;
    const key = `${scope}:${action}:${row?.id ?? ''}:${action === 'answer' ? answer.trim() : ''}`;
    if (retryIdentity.current?.key !== key) {
      if (typeof crypto === 'undefined') {
        setError(t('deliveryWorkspace.followupError'));
        return;
      }
      retryIdentity.current = { key, id: createOperationId() };
    }
    const operationId = retryIdentity.current.id;
    setBusy(true);
    setError('');
    try {
      await mutateFollowup(
        productId,
        action,
        { operationId, workType, workId, ...(action === 'answer' ? { text: answer.trim() } : {}) },
        row?.id,
      );
      if (currentScope.current !== scope) return;
      retryIdentity.current = null;
      setAnswer('');
      await load();
      window.dispatchEvent(new Event(DELIVERY_UPDATED_EVENT));
    } catch (err) {
      if (currentScope.current !== scope) return;
      setError(t(followupErrorKey(err)));
      // Preserve the operation identity for retry after ambiguous network outcomes.
    } finally {
      if (currentScope.current === scope) setBusy(false);
    }
  };
  const pending = rows.filter(row => row.status === 'awaitingResponse');
  if (!available && enabled !== true) return null;
  if (hideWhenEmpty && !rows.length && !error && !(allowRequest && available && !loading)) return null;
  return (
    <section className={`mt-3 rounded-md border p-3 ${styles.surface}`} aria-label={t('deliveryWorkspace.followups')}>
      <h3 className={`text-xs font-semibold ${styles.textPrimary}`}>{t('deliveryWorkspace.followups')}</h3>
      {!available ? (
        <p className={`mt-2 text-xs ${styles.textMuted}`}>{t('deliveryWorkspace.followupUnavailable')}</p>
      ) : (
        <>
          {loading && (
            <p role="status" className="mt-2 text-xs">
              {t('deliveryWorkspace.followupLoading')}
            </p>
          )}
          {error && (
            <div role="alert" className="mt-2 text-xs">
              <p>{error}</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void load()}
                className={`mt-1 rounded border p-1 ${styles.buttonSecondary}`}
              >
                {t('deliveryWorkspace.retry')}
              </button>
            </div>
          )}
          {!loading && !rows.length && !error && (
            <p className={`mt-2 text-xs ${styles.textMuted}`}>{t('deliveryWorkspace.noFollowups')}</p>
          )}
          {rows.map(row => (
            <div key={row.id} className={`mt-3 border-t pt-2 text-xs ${styles.border}`}>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold">{t(`deliveryWorkspace.${row.status}`)}</span>
                <time>{deliveryDate(row.requestedAt, locale)}</time>
              </div>
              {row.responseText && (
                <p className={`mt-2 whitespace-pre-wrap break-words ${styles.textSecondary}`}>{row.responseText}</p>
              )}
              {row.status === 'awaitingResponse' && row.requestedByUserId === userId && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act('remind', row)}
                    className={`rounded border px-2 py-1 ${styles.buttonSecondary}`}
                  >
                    {t('deliveryWorkspace.sendReminder')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act('cancel', row)}
                    className={`rounded border px-2 py-1 ${styles.buttonSecondary}`}
                  >
                    {t('deliveryWorkspace.cancelFollowup')}
                  </button>
                </div>
              )}
              {row.status === 'awaitingResponse' && row.requestedToUserId === userId && (
                <div className="mt-2">
                  <textarea
                    aria-label={t('deliveryWorkspace.answerFollowup')}
                    value={answer}
                    maxLength={4000}
                    rows={2}
                    onChange={event => setAnswer(event.target.value)}
                    className={`w-full rounded border p-2 ${styles.input}`}
                  />
                  <button
                    type="button"
                    disabled={busy || !answer.trim()}
                    onClick={() => void act('answer', row)}
                    className={`mt-1 rounded px-2 py-1 ${styles.buttonPrimary}`}
                  >
                    {t('deliveryWorkspace.answerFollowup')}
                  </button>
                </div>
              )}
            </div>
          ))}
          {allowRequest && !pending.length && !loading && !error && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void act('request')}
              className={`mt-3 w-full rounded px-3 py-2 text-xs font-semibold ${styles.buttonPrimary}`}
            >
              {t('deliveryWorkspace.requestUpdate')}
            </button>
          )}
        </>
      )}
    </section>
  );
}
