import clsx from 'clsx';
import { translateFor } from '@/i18n';
import { useAvailabilityPreference } from '../../hooks/useAvailabilityPreference';
import { presenceStatusLabel } from '../../utils/presence/presenceState';
import { AVAILABILITY_OPTIONS, MANUAL_AVAILABILITIES } from './availabilityOptions';

/** Lets the signed-in user set their own status. */
export function AvailabilitySelector({ locale }: { locale: string }) {
  const { availability, saving, isConnected, setManualAvailability } = useAvailabilityPreference();
  return (
    <div className="border-b px-3 py-2 border-blue-100/50 dark:border-slate-700/50">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-tr-text-tertiary">
        {translateFor(locale.startsWith('tr'), 'ui.availabilitySelector.setStatus')}
      </p>
      <div
        className="flex flex-wrap gap-1"
        role="group"
        aria-busy={saving || undefined}
        aria-label={translateFor(locale.startsWith('tr'), 'ui.availabilitySelector.availabilityStatus')}
      >
        {MANUAL_AVAILABILITIES.map(preference => {
          const { status, dotClassName } = AVAILABILITY_OPTIONS[preference];
          const selected = availability?.preference === preference;
          return (
            <button
              key={preference}
              type="button"
              disabled={!isConnected || saving}
              aria-pressed={selected}
              onClick={() => void setManualAvailability(preference)}
              className={clsx(
                'flex flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium transition disabled:opacity-50',
                selected
                  ? 'bg-blue-50 text-blue-800 dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-700/50',
              )}
            >
              <span className={clsx('h-2 w-2 rounded-full', dotClassName)} />
              {presenceStatusLabel(status, locale)}
              {selected && <span aria-hidden="true">✓</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
