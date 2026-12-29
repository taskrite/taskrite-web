import ChevronLeft from '@/components/icons/material/ChevronLeft';
import Close from '@/components/icons/material/Close';

type Props = { label: string; onClick: () => void };

export function InspectorBackButton({ label, onClick }: Props) {
  return (
    <button type="button" onClick={onClick} className="calendar-button calendar-icon-button" aria-label={label}>
      <ChevronLeft fontSize="small" />
    </button>
  );
}

export function InspectorCloseButton({ label, onClick }: Props) {
  return (
    <button type="button" onClick={onClick} className="calendar-button calendar-icon-button" aria-label={label}>
      <Close fontSize="small" />
    </button>
  );
}
