import React from 'react';

type IconProps = { size: number; strokeWidth?: number; style?: React.CSSProperties };

function StrokeIcon({ size, strokeWidth = 2, style, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      aria-hidden="true"
      style={style}
    >
      {children}
    </svg>
  );
}

export const CalendarIcon = () => (
  <StrokeIcon size={12} strokeWidth={2.2}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 10h18" />
  </StrokeIcon>
);

export const LockIcon = () => (
  <StrokeIcon size={12} strokeWidth={2.2}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </StrokeIcon>
);

export const FilterIcon = () => (
  <StrokeIcon size={15}>
    <path d="M4 6h16M7 12h10M10 18h4" />
  </StrokeIcon>
);

export const PlusIcon = () => (
  <StrokeIcon size={16}>
    <path d="M12 5v14M5 12h14" />
  </StrokeIcon>
);

export const CloseIcon = () => (
  <StrokeIcon size={16} strokeWidth={2.2}>
    <path d="M18 6 6 18M6 6l12 12" />
  </StrokeIcon>
);

export const CheckIcon = () => (
  <StrokeIcon size={12} strokeWidth={3}>
    <path d="m5 13 4 4L19 7" />
  </StrokeIcon>
);

export const DisclosureIcon = ({ open }: { open: boolean }) => (
  <StrokeIcon size={14} strokeWidth={2.2} style={{ transform: open ? 'rotate(90deg)' : undefined }}>
    <path d="m9 6 6 6-6 6" />
  </StrokeIcon>
);

/** Sized by the search field's stylesheet. */
export const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
