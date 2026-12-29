import type { ManualAvailability } from '../../hooks/useAvailabilityPreference';
import type { PresenceStatus } from '../../utils/presence/presenceState';

/** The statuses a person can set by hand, with the presence they stand for and the colour of their dot. */
export const AVAILABILITY_OPTIONS: Record<ManualAvailability, { status: PresenceStatus; dotClassName: string }> = {
  Online: { status: 'online', dotClassName: 'bg-emerald-500' },
  Away: { status: 'away', dotClassName: 'bg-amber-500' },
  Busy: { status: 'busy', dotClassName: 'bg-red-500' },
};

export const MANUAL_AVAILABILITIES: ManualAvailability[] = ['Online', 'Away', 'Busy'];
