import React from 'react';
import { render, screen } from '@testing-library/react';
import AccountPlanSummary from '../AccountPlanSummary';
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
it('renders backend limits without substituting Free defaults or exposing checkout', () => {
  render(
    <AccountPlanSummary
      accountName="Independent Company"
      atProductLimit
      overview={{
        accountId: 33,
        planName: 'Free',
        features: [{ featureKey: 'MaxUploadFileMb', isEnabled: true, limitValue: 7 }],
        usage: [
          { metricKey: 'MaxProducts', usedValue: 2, limitValue: 2 },
          { metricKey: 'MaxUsers', usedValue: 4, limitValue: 9 },
          { metricKey: 'StorageMb', usedValue: 31, limitValue: 256 },
        ],
      }}
    />,
  );
  expect(screen.getByText('Products:')).toHaveTextContent('Products: 2 / 2');
  expect(screen.getByText('Users:')).toHaveTextContent('Users: 4 / 9');
  expect(screen.getByText('Storage:')).toHaveTextContent('Storage: 31 / 256 MB');
  expect(screen.getByText('Single file:')).toHaveTextContent('Single file: 7 MB');
  expect(screen.getByRole('region', { name: /Independent Company/ })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Product limit reached');
  expect(screen.queryByText(/Permission and quota are separate/)).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('keeps unknown usage distinct from zero and displays only public quota metrics', () => {
  render(
    <AccountPlanSummary
      accountName="A"
      atProductLimit={false}
      overview={{
        planName: 'Free',
        usage: [
          { metricKey: 'MaxDepartments', limitValue: 12 },
          { metricKey: 'StorageMb', usedValue: 0, limitValue: 100 },
          { metricKey: 'InternalCounter', usedValue: 9, limitValue: 10 },
        ],
        features: [{ featureKey: 'MaxUploadFileMb', isEnabled: false, limitValue: 1 }],
      }}
    />,
  );
  expect(screen.getByText('Departments:').parentElement).toHaveTextContent('— / 12');
  expect(screen.getByText('Storage:').parentElement).toHaveTextContent('0 / 100 MB');
  expect(screen.queryByText(/InternalCounter|Single file|Usage for this company/)).not.toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
it('preserves a non-product quota warning', () => {
  render(
    <AccountPlanSummary
      accountName="A"
      atProductLimit={false}
      overview={{ usage: [{ metricKey: 'StorageMb', usedValue: 128, limitValue: 128 }] }}
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent('A usage limit has been reached');
});
