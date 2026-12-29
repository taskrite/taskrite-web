import { translateFor } from '@/i18n';
import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { useChatHub } from '@/context/ChatHubContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';

export type ManualAvailability = 'Online' | 'Away' | 'Busy';
type AvailabilityValue = { preference: ManualAvailability; version: number };

function useAvailabilityPreferenceState() {
  const { user } = useAuth();
  const { connection, isConnected } = useChatHub();
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [availability, setAvailability] = React.useState<AvailabilityValue | null>(null);
  const [saving, setSaving] = React.useState(false);
  const pending = React.useRef<symbol | null>(null);
  const acceptCurrent = React.useRef<((value: AvailabilityValue) => void) | null>(null);

  React.useEffect(() => {
    if (!connection || !isConnected || !user?.userId) {
      setAvailability(null);
      setSaving(false);
      return;
    }
    let cancelled = false;
    const accept = (value: { preference: string; version: number }) => {
      if (cancelled || !['Online', 'Away', 'Busy'].includes(value?.preference) || !Number.isFinite(value?.version))
        return;
      setAvailability(current => (current && current.version > value.version ? current : (value as AvailabilityValue)));
    };
    acceptCurrent.current = accept;
    setAvailability(null);
    setSaving(false);
    connection.on('AvailabilityPreferenceChanged', accept);
    void connection
      .invoke<AvailabilityValue>('GetMyAvailability')
      .then(accept)
      .catch(() => {});
    return () => {
      cancelled = true;
      acceptCurrent.current = null;
      pending.current = null;
      connection.off('AvailabilityPreferenceChanged', accept);
    };
  }, [connection, isConnected, user?.userId]);

  const setManualAvailability = React.useCallback(
    async (preference: ManualAvailability) => {
      const accept = acceptCurrent.current;
      if (!connection || !isConnected || !accept || pending.current) return;
      const ownership = Symbol();
      pending.current = ownership;
      setSaving(true);
      try {
        const result = await connection.invoke<AvailabilityValue>('SetAvailabilityPreference', preference);
        if (pending.current === ownership) accept(result);
      } catch {
        if (pending.current === ownership)
          addNotification(
            translateFor(locale.startsWith('tr'), 'ui.useAvailabilityPreference.couldNotUpdateStatus'),
            'error',
          );
      } finally {
        if (pending.current === ownership) {
          pending.current = null;
          setSaving(false);
        }
      }
    },
    [connection, isConnected, addNotification, locale],
  );

  return React.useMemo(
    () => ({ availability, saving, isConnected, setManualAvailability }),
    [availability, saving, isConnected, setManualAvailability],
  );
}

export type AvailabilityPreferenceValue = ReturnType<typeof useAvailabilityPreferenceState>;

const disconnected: AvailabilityPreferenceValue = {
  availability: null,
  saving: false,
  isConnected: false,
  setManualAvailability: async () => {},
};
const AvailabilityPreferenceContext = React.createContext<AvailabilityPreferenceValue | null>(null);

/** One hub subscription and one GetMyAvailability call shared by every status dot and selector. */
export function AvailabilityPreferenceProvider({ children }: { children: React.ReactNode }) {
  const value = useAvailabilityPreferenceState();
  return React.createElement(AvailabilityPreferenceContext.Provider, { value }, children);
}

export function useAvailabilityPreference(): AvailabilityPreferenceValue {
  return React.useContext(AvailabilityPreferenceContext) ?? disconnected;
}
