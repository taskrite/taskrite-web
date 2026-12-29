import { useAvailabilityPreference } from '../../hooks/useAvailabilityPreference';
import { presenceStatusLabel } from '../../utils/presence/presenceState';
import { AVAILABILITY_OPTIONS } from './availabilityOptions';

/** The signed-in user's own status, as a small dot on their avatar; nothing while chat is offline. */
export function AvailabilityDot({ locale, className = '' }: { locale: string; className?: string }) {
  const { availability } = useAvailabilityPreference();
  if (!availability) return null;
  const { status, dotClassName } = AVAILABILITY_OPTIONS[availability.preference];
  return (
    <span
      aria-hidden="true"
      title={presenceStatusLabel(status, locale)}
      className={`tr-availability-dot absolute block h-2.5 w-2.5 rounded-full ${dotClassName} ${className}`}
    />
  );
}
