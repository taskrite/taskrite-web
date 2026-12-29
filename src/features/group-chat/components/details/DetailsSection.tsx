import type React from 'react';

export function DetailsSection({
  title,
  count,
  action,
  children,
}: {
  title: string;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="chat-details-section">
      <header>
        <h4>
          {title}
          {typeof count === 'number' && <span>{count}</span>}
        </h4>
        {action}
      </header>
      {children}
    </section>
  );
}
