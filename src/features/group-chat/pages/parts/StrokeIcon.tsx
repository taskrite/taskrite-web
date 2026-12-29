import React from 'react';

type StrokeIconProps = {
  className: string;
  strokeWidth: string;
  /** SVG path data in a 24x24 box. */
  d: string;
  /** Hides the icon from assistive technology. */
  hidden?: boolean;
};

/** A line icon drawn from one or more SVG paths in the text colour. */
export const StrokeIcon: React.FC<StrokeIconProps> = ({ className, strokeWidth, d, hidden }) => (
  <svg
    className={className}
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    aria-hidden={hidden}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);
