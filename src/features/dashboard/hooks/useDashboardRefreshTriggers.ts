import React from 'react';
import { useChatHub } from '@/context/ChatHubContext';
import { field } from '@/lib/api/payload';
import { acquireProductGroup, waitForProductGroup } from '@/lib/realtime/productGroupSubscription';
import { createRefreshQueue } from '../utils/refreshQueue';
import type { LoadOptions } from './useDashboardData';

const DATA_EVENTS = ['TaskCreated', 'TaskUpdated', 'TaskDeleted', 'SupportTicketChanged'];
const ACCESS_EVENT = 'DashboardAccessChanged';
const REFRESH_DELAY = 180;

type UseDashboardRefreshTriggersOptions = {
  productId: number | null;
  identityScope: string;
  /** Counts up whenever the workspace checked the user's access again. */
  validationRevision: number | undefined;
  layoutStorageKey: string;
  editing: boolean;
  load: (options: LoadOptions) => Promise<void>;
  setRevalidating: (revalidating: boolean) => void;
  onLayoutConflict: () => void;
};

/** Everything that reloads the dashboard without the user asking: access checks, other tabs and realtime events. */
export function useDashboardRefreshTriggers({
  productId,
  identityScope,
  validationRevision,
  layoutStorageKey,
  editing,
  load,
  setRevalidating,
  onLayoutConflict,
}: UseDashboardRefreshTriggersOptions) {
  const { connection, isConnected } = useChatHub();
  // The subscriptions outlive single renders and must not be rebuilt when the period or the draft changes.
  const loadRef = React.useRef(load);
  loadRef.current = load;
  const editingRef = React.useRef(editing);
  editingRef.current = editing;

  const previousValidation = React.useRef(validationRevision);
  React.useEffect(() => {
    if (previousValidation.current === validationRevision) return;
    previousValidation.current = validationRevision;
    void loadRef.current({ refresh: true, authorization: true, layout: !editingRef.current });
  }, [validationRevision]);

  React.useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== layoutStorageKey || !event.newValue) return;
      if (editingRef.current) onLayoutConflict();
      else void loadRef.current({ refresh: true, authorization: true, layout: true });
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [layoutStorageKey, onLayoutConflict]);

  React.useEffect(() => {
    if (!connection || !productId) return;
    const queue = createRefreshQueue(() => loadRef.current({ refresh: true }), REFRESH_DELAY);
    const isForThisProduct = (event: unknown) => Number(field(event, 'productId', 'ProductId')) === productId;
    const handleDataChange = (event: unknown) => {
      if (isForThisProduct(event)) queue.schedule();
    };
    const handleAccessChange = (event: unknown) => {
      if (!isForThisProduct(event)) return;
      setRevalidating(true);
      void loadRef.current({ refresh: true, authorization: true, layout: !editingRef.current });
    };
    DATA_EVENTS.forEach(name => connection.on(name, handleDataChange));
    connection.on(ACCESS_EVENT, handleAccessChange);

    let releaseGroup: (() => void) | undefined;
    if (isConnected) {
      releaseGroup = acquireProductGroup(connection, productId);
      // Reconnect gaps require a fresh authorized read after the existing group join.
      void waitForProductGroup(connection, productId).then(queue.schedule);
    } else {
      setRevalidating(true);
    }
    return () => {
      queue.stop();
      releaseGroup?.();
      DATA_EVENTS.forEach(name => connection.off(name, handleDataChange));
      connection.off(ACCESS_EVENT, handleAccessChange);
    };
  }, [connection, productId, isConnected, identityScope, setRevalidating]);
}
