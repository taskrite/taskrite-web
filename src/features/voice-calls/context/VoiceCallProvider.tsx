import React, { useEffect, useSyncExternalStore } from 'react';
import { useChatHub } from '@/context/ChatHubContext';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { VoiceCallManager } from '../utils/webrtc/VoiceCallManager';
import { GroupVoiceCallManager } from '../utils/webrtc/GroupVoiceCallManager';
import { CallOverlay } from '../components/CallUI';
import { createGroupCallLifecycle } from '../api/groupCallLifecycle';
import { GroupVoiceCallContext, VoiceCallContext } from './voiceCallContexts';

const emptySubscribe = () => () => {};
const emptySnapshot = () => null;

export function VoiceCallProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { connection, isConnected } = useChatHub();
  const { currentAccountId, currentProductId } = useProduct();
  // Construct in an effect so abandoned renders/StrictMode never leak hub listeners or timers.
  const [manager, setManager] = React.useState<VoiceCallManager | null>(null);
  const [groupManager, setGroupManager] = React.useState<GroupVoiceCallManager | null>(null);
  useEffect(() => {
    if (!connection || !user || !currentAccountId || !currentProductId) {
      setManager(null);
      setGroupManager(null);
      return;
    }
    const next: VoiceCallManager = new VoiceCallManager(
      connection,
      user.userId,
      currentAccountId,
      currentProductId,
      () => Boolean(groups.getSnapshot().busy || groups.getSnapshot().call),
    );
    const groups: GroupVoiceCallManager = new GroupVoiceCallManager(
      connection,
      user.userId,
      currentAccountId,
      currentProductId,
      () =>
        Boolean(
          next.getSnapshot().busy ||
          (next.getSnapshot().call && ['Ringing', 'Connecting', 'Connected'].includes(next.getSnapshot().call!.state)),
        ),
      createGroupCallLifecycle(user.userId, currentAccountId, currentProductId, () => connection.connectionId),
    );
    setManager(next);
    setGroupManager(groups);
    const reset = () => {
      next.dispose();
      groups.dispose();
    };
    const leaving = () => {
      void next.end();
      groups.leaveForPageHide();
    };
    window.addEventListener(SESSION_SCOPE_RESET_EVENT, reset);
    window.addEventListener('pagehide', leaving);
    return () => {
      window.removeEventListener(SESSION_SCOPE_RESET_EVENT, reset);
      window.removeEventListener('pagehide', leaving);
      next.dispose();
      groups.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the call client is per user id; the user object is recreated on profile refresh
  }, [connection, user?.userId, currentAccountId, currentProductId]);
  useEffect(() => {
    if (manager) void manager.setOnline(isConnected);
  }, [manager, isConnected]);
  const current =
    manager?.userId === user?.userId &&
    manager?.accountId === currentAccountId &&
    manager?.productId === currentProductId
      ? manager
      : null;
  const state = useSyncExternalStore(
    current?.subscribe ?? emptySubscribe,
    current?.getSnapshot ?? emptySnapshot,
    current?.getSnapshot ?? emptySnapshot,
  );
  const currentGroup =
    groupManager?.userId === user?.userId &&
    groupManager?.accountId === currentAccountId &&
    groupManager?.productId === currentProductId
      ? groupManager
      : null;
  const groupState = useSyncExternalStore(
    currentGroup?.subscribe ?? emptySubscribe,
    currentGroup?.getSnapshot ?? emptySnapshot,
    currentGroup?.getSnapshot ?? emptySnapshot,
  );
  useEffect(() => {
    if (!currentGroup) return;
    if (state?.availability && !state.availability.enabled) currentGroup.disable();
    void currentGroup.setOnline(Boolean(isConnected && state?.enabled));
  }, [currentGroup, isConnected, state?.enabled, state?.availability]);
  const value = React.useMemo(() => ({ manager: current, state }), [current, state]);
  const groupValue = React.useMemo(() => ({ manager: currentGroup, state: groupState }), [currentGroup, groupState]);
  return (
    <VoiceCallContext.Provider value={value}>
      <GroupVoiceCallContext.Provider value={groupValue}>
        {children}
        <CallOverlay />
      </GroupVoiceCallContext.Provider>
    </VoiceCallContext.Provider>
  );
}
