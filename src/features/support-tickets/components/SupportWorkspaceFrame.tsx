import React from 'react';

type Props = {
  pageBackground: string;
  /** The element that scrolls the whole page. */
  scrollRef?: React.Ref<HTMLDivElement>;
  children: React.ReactNode;
};

/** Scroll container and padding shared by the ticket list and the ticket page. */
export default function SupportWorkspaceFrame({ pageBackground, scrollRef, children }: Props) {
  return (
    <div ref={scrollRef} className={`h-full overflow-y-auto ${pageBackground}`}>
      <div className="support-workspace support-tickets-workspace w-full px-4 py-4 sm:px-6">{children}</div>
    </div>
  );
}
