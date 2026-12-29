import React from 'react';
import { useChatHub } from '@/context/ChatHubContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { translate } from '@/i18n';
import { acquireProductGroup } from '@/lib/realtime/productGroupSubscription';
import { normalizeCalendarChangedPayload, shouldHandleCalendarChanged } from '../utils/realtime';
import type { CalendarInspector, EventSelection } from './useCalendarInspector';

const REFRESH_DELAY_MS = 150;

type Options = {
  scope: ReturnType<typeof useAsyncScope>;
  productId: number | null;
  inspector: Pick<CalendarInspector, 'selection' | 'closeItem' | 'loadDetail'>;
  loadPlanner: () => Promise<void>;
  loadInvitations: () => Promise<void>;
  /** Reads everything again; events may have been missed while the connection was down. */
  refreshAll: () => void;
};

/** Keeps the planner in step with changes other people make in the same product. */
export function useCalendarRealtime(options: Options) {
  const { scope, productId, loadPlanner, loadInvitations, refreshAll } = options;
  const { selection, closeItem, loadDetail } = options.inspector;
  const { connection, isConnected } = useChatHub();
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  // Read through a ref: a new language must not leave and join the product group again.
  const localeRef = React.useRef(locale);
  localeRef.current = locale;

  // Read through refs: a new period or filter must not leave and join the product group again.
  const refreshAllRef = React.useRef(refreshAll);
  const loadPlannerRef = React.useRef(loadPlanner);
  React.useLayoutEffect(() => {
    refreshAllRef.current = refreshAll;
    loadPlannerRef.current = loadPlanner;
  }, [refreshAll, loadPlanner]);

  const wasConnected = React.useRef(isConnected);
  React.useEffect(() => {
    const reconnected = !wasConnected.current && isConnected;
    wasConnected.current = isConnected;
    if (!connection || !isConnected || !productId) return;

    const ownsScope = scope.capture();
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let detailToRefresh: EventSelection | null = null;
    // A burst refreshes each affected resource once. Deletion invalidates selection immediately.
    const queueRefresh = () => {
      if (refreshTimer !== undefined) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = undefined;
        void loadPlannerRef.current();
        void loadInvitations();
        if (detailToRefresh && selection.current === detailToRefresh) void loadDetail(detailToRefresh);
        detailToRefresh = null;
      }, REFRESH_DELAY_MS);
    };

    const releaseProduct = acquireProductGroup(connection, productId, error => {
      if (!ownsScope()) return;
      console.error('Calendar JoinProductGroup failed', error);
      addNotification(translate(localeRef.current, 'common.liveUpdatesUnavailable'), 'warning', 5000);
    });

    const handleCalendarChanged = (raw: unknown) => {
      const payload = normalizeCalendarChangedPayload(raw);
      if (!ownsScope() || !shouldHandleCalendarChanged(payload, productId)) return;

      queueRefresh();

      const selected = selection.current;
      if (!selected || payload?.eventId !== selected.id) return;

      if (payload.action === 'deleted') {
        closeItem();
        return;
      }

      detailToRefresh = selected;
    };

    connection.on('CalendarChanged', handleCalendarChanged);
    if (reconnected) refreshAllRef.current();

    return () => {
      if (refreshTimer !== undefined) clearTimeout(refreshTimer);
      connection.off('CalendarChanged', handleCalendarChanged);
      releaseProduct();
    };
  }, [addNotification, closeItem, connection, isConnected, loadDetail, loadInvitations, productId, scope, selection]);
}
