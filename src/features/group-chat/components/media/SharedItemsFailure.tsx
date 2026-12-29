import { translateFor } from '@/i18n';
import React from 'react';

export function SharedItemsFailure({
  message,
  locale,
  onRetry,
}: {
  message: string;
  locale: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="rounded-md border border-amber-500/40 p-3 text-sm text-amber-700 dark:text-amber-300">
      <p>{message}</p>
      <p>{translateFor(locale.startsWith('tr'), 'ui.sharedItemsFailure.completeSharedItemsList')}</p>
      {onRetry && (
        <button type="button" className="mt-2 underline" onClick={onRetry}>
          {translateFor(locale.startsWith('tr'), 'ui.sharedItemsFailure.retry')}
        </button>
      )}
    </div>
  );
}
