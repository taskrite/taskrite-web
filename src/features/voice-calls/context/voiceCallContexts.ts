import { createContext, useContext } from 'react';
import type { CallSnapshot, GroupCallSnapshot } from '../types';
import type { GroupVoiceCallManager } from '../utils/webrtc/GroupVoiceCallManager';
import type { VoiceCallManager } from '../utils/webrtc/VoiceCallManager';

type VoiceCallContextValue = { manager: VoiceCallManager | null; state: CallSnapshot | null };
type GroupVoiceCallContextValue = { manager: GroupVoiceCallManager | null; state: GroupCallSnapshot | null };

// Apart from the provider: the provider renders the call screens, and those read these contexts.
export const VoiceCallContext = createContext<VoiceCallContextValue>({ manager: null, state: null });
export const GroupVoiceCallContext = createContext<GroupVoiceCallContextValue>({ manager: null, state: null });

export const useVoiceCall = () => useContext(VoiceCallContext);
export const useGroupVoiceCall = () => useContext(GroupVoiceCallContext);
