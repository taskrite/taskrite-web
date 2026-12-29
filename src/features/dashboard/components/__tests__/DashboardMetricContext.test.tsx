import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import DashboardMetricContext from '../DashboardMetricContext';
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ locale: 'en', t: jest.requireActual('@/i18n').getT('en') }),
}));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentProduct: 'Atlas', currentAccountName: 'Company B' }),
}));
it('identifies the company, product, receipt time and independent metric periods', () => {
  const received = new Date('2026-10-22T12:00:00Z');
  render(
    <DashboardMetricContext
      data={{ weeklyProgressData: [{ date: '2026-10-19' }, { date: '2026-10-25' }] } as any}
      department="Software"
      loadedAt={received}
    />,
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Dashboard information' }));
  const context = screen.getByRole('dialog');
  expect(context).toHaveTextContent('Company B · Atlas');
  expect(context).toHaveTextContent('selected period');
  expect(context).toHaveTextContent('including completion of older tasks');
  expect(context).toHaveTextContent('only inbound queues');
  expect(context.querySelector('time')).toHaveAttribute('dateTime', received.toISOString());
  expect(context).toHaveTextContent('10/19/2026');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Dashboard information' })).toHaveFocus();
});
it('does not invent a date range or receipt time before a successful response', () => {
  render(<DashboardMetricContext data={null} department="General" loadedAt={null} />);
  fireEvent.click(screen.getByRole('button', { name: 'Dashboard information' }));
  expect(screen.getByRole('dialog').querySelector('time')).toBeNull();
  expect(screen.getByRole('dialog')).not.toHaveTextContent('Invalid Date');
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
