import React from 'react';

function StrokeIcon({
  size = 14,
  strokeWidth = 2,
  children,
  ...rest
}: {
  size?: number;
  strokeWidth?: number;
  children: React.ReactNode;
  'data-open'?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const PreviousIcon = () => (
  <StrokeIcon>
    <path d="M15 6l-6 6 6 6" />
  </StrokeIcon>
);

export const NextIcon = () => (
  <StrokeIcon>
    <path d="M9 6l6 6-6 6" />
  </StrokeIcon>
);

export const MenuArrowIcon = () => (
  <StrokeIcon size={12}>
    <path d="M6 9l6 6 6-6" />
  </StrokeIcon>
);

/** Points right; the stylesheet turns it down while the group is open. */
export const GroupArrowIcon = ({ open }: { open: boolean }) => (
  <StrokeIcon size={12} strokeWidth={2.4} data-open={open || undefined}>
    <path d="M9 6l6 6-6 6" />
  </StrokeIcon>
);

export const CloseIcon = () => (
  <StrokeIcon size={12} strokeWidth={2.4}>
    <path d="M6 6l12 12M18 6L6 18" />
  </StrokeIcon>
);

export const FilterIcon = () => (
  <StrokeIcon>
    <path d="M4 6h16M7 12h10M10 18h4" />
  </StrokeIcon>
);

export const SearchIcon = () => (
  <StrokeIcon>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </StrokeIcon>
);
