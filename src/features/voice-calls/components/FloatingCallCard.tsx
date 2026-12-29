import React, { useState } from 'react';
import DragIndicatorRounded from '@/components/icons/material/DragIndicatorRounded';
import OpenInFullRounded from '@/components/icons/material/OpenInFullRounded';
import OpenWithRounded from '@/components/icons/material/OpenWithRounded';
import RemoveRounded from '@/components/icons/material/RemoveRounded';
import { useCallCopy } from '../hooks/useCallCopy';
import { useFloatingCorner } from '../hooks/useFloatingCorner';

/** Card of a running call while browsing other pages: drag it to any corner (it snaps) or minimize it to a pill. */
export function FloatingCallCard({
  className,
  label,
  identity,
  children,
}: {
  className: string;
  label: string;
  identity: React.ReactNode;
  children: (minimized: boolean) => React.ReactNode;
}) {
  const copy = useCallCopy();
  const [minimized, setMinimized] = useState(false);
  const floating = useFloatingCorner();
  const cornerLabel = copy('Kartı başka köşeye taşı', 'Move card to another corner');
  const sizeLabel = minimized ? copy('Paneli genişlet', 'Expand controls') : copy('Paneli küçült', 'Minimize controls');
  return (
    <div
      ref={floating.card}
      className={`tr-call-floating ${className} corner-${floating.corner} ${minimized ? 'is-minimized' : ''} ${floating.dragging ? 'is-dragging' : ''}`}
      style={floating.style}
    >
      <section className="tr-call-card" aria-label={label}>
        <div className="tr-call-floating-header">
          <span className="tr-call-drag-handle" {...floating.handle} aria-hidden="true">
            <DragIndicatorRounded fontSize="small" />
          </span>
          {identity}
          <button type="button" aria-label={cornerLabel} title={cornerLabel} onClick={floating.next}>
            <OpenWithRounded fontSize="small" />
          </button>
          <button
            type="button"
            title={sizeLabel}
            aria-label={sizeLabel}
            aria-expanded={!minimized}
            onClick={() => setMinimized(value => !value)}
          >
            {minimized ? <OpenInFullRounded fontSize="small" /> : <RemoveRounded fontSize="small" />}
          </button>
        </div>
        {children(minimized)}
      </section>
    </div>
  );
}
