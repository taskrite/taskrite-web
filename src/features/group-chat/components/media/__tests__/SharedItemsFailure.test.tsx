import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { SharedItemsFailure } from '../SharedItemsFailure';
test.each(['tr', 'en'])('%s incomplete result is explicit and retry is user-driven', locale => {
  const retry = jest.fn();
  render(<SharedItemsFailure message="Safe message" locale={locale} onRetry={retry} />);
  expect(screen.getByRole('alert')).toHaveTextContent(
    locale === 'tr' ? 'tamamı doğrulanamadı' : 'complete shared-items list could not be verified',
  );
  expect(retry).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: locale === 'tr' ? 'Yeniden dene' : 'Retry' }));
  expect(retry).toHaveBeenCalledTimes(1);
});
