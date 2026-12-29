import React from 'react';
import './icons.css';

/**
 * Lightweight replacement for MUI's SvgIcon: same 24x24 Material Icons artwork and the props this app uses
 * (fontSize, sx.fontSize, className, style, titleAccess, htmlColor), without @mui/material or Emotion.
 */
export type IconProps = Omit<React.SVGProps<SVGSVGElement>, 'ref' | 'fontSize'> & {
  fontSize?: 'inherit' | 'small' | 'medium' | 'large' | number | string;
  /** Only the size/spacing keys that existing call sites use are supported. */
  sx?: {
    fontSize?: number | string;
    marginTop?: number | string;
    marginRight?: number | string;
    marginLeft?: number | string;
  };
  /** Accessible name; without it the icon is decorative (aria-hidden). */
  titleAccess?: string;
  htmlColor?: string;
};

const NAMED_SIZES: Record<string, string> = {
  small: '1.25rem',
  medium: '1.5rem',
  large: '2.1875rem',
  inherit: 'inherit',
};
const toCss = (value: number | string | undefined) => (typeof value === 'number' ? `${value}px` : value);

export function createIcon(displayName: string, artwork: React.ReactNode) {
  const Icon = React.forwardRef<SVGSVGElement, IconProps>(function Icon(
    { fontSize = 'medium', sx, titleAccess, htmlColor, className, style, children, ...rest },
    ref,
  ) {
    const size = typeof fontSize === 'string' && fontSize in NAMED_SIZES ? NAMED_SIZES[fontSize] : toCss(fontSize);
    const sxStyle: React.CSSProperties = sx
      ? {
          fontSize: toCss(sx.fontSize),
          marginTop: toCss(sx.marginTop),
          marginRight: toCss(sx.marginRight),
          marginLeft: toCss(sx.marginLeft),
        }
      : {};
    return (
      <svg
        ref={ref}
        viewBox="0 0 24 24"
        focusable="false"
        aria-hidden={titleAccess ? undefined : (rest['aria-hidden'] ?? true)}
        role={titleAccess ? 'img' : undefined}
        className={className ? `tr-icon ${className}` : 'tr-icon'}
        style={{ fontSize: size, color: htmlColor, ...sxStyle, ...style }}
        data-icon={displayName}
        {...rest}
      >
        {titleAccess ? <title>{titleAccess}</title> : null}
        {artwork}
        {children}
      </svg>
    );
  });
  Icon.displayName = displayName;
  return Icon;
}
