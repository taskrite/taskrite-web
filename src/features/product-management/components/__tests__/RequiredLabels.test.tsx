import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { FormField } from '../FormField';
import { ClockworkMetricStrip } from '@/features/clockwork/components/ClockworkShared';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
jest.mock('react-router-dom', () => ({
  Link: ({ children, to, ...props }: any) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
function luminance(hex: string) {
  const rgb = hex
    .match(/\w\w/g)!
    .map(n => parseInt(n, 16) / 255)
    .map(n => (n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4)));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
test.each([
  ['light', '334155', 'ffffff'],
  ['dark', 'e2e8f0', '0f172a'],
  ['dark', 'e2e8f0', '1e293b'],
] as const)('%s required text uses an AA source pair (%s/%s)', (theme, fg, bg) => {
  expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  const long = 'Zorunlu ürün ve çalışma alanı / Required product and workspace name *';
  render(
    <>
      <FormField theme={theme} label={long}>
        <input required aria-describedby="helper error" disabled />
      </FormField>
      <span id="helper">Scope help</span>
      <span id="error" role="alert">
        Required value
      </span>
      <ClockworkMetricStrip theme={theme} items={[{ label: 'Recorded duration', value: '1h' }]} />
    </>,
  );
  expect(screen.getByLabelText(long)).toBeDisabled();
  expect(screen.getByLabelText(long)).toHaveAccessibleDescription('Scope help Required value');
  expect(screen.getByText(long)).toHaveClass('break-words', 'text-[13px]', getWorkspaceStyles(theme).textLabel);
  const metric = screen.getByText('Recorded duration', { selector: 'dt' });
  expect(metric.closest('dl')).toHaveClass('clockwork-metrics');
  expect(within(metric.parentElement!).getByText('1h', { selector: 'dd' })).toBeVisible();
});

test.each(['light', 'dark'] as const)(
  '%s form feedback links required field, helper, error and save status accessibly',
  theme => {
    render(
      <FormField
        theme={theme}
        label="Product name"
        id="product-name"
        required
        helperText="Use a clear name"
        error="A name is required"
        feedback={{ state: 'saving', message: 'Saving changes' }}
      >
        <input />
      </FormField>,
    );
    const input = screen.getByRole('textbox', { name: 'Product name' });
    expect(input).toHaveAttribute('id', 'product-name');
    expect(input).toHaveAttribute('required');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Use a clear name A name is required');
    expect(screen.getByRole('alert')).toHaveTextContent('A name is required');
    expect(screen.getByRole('status')).toHaveTextContent('Saving changes');
  },
);

test.each([
  ['saving', 'status'],
  ['saved', 'status'],
  ['failed', 'alert'],
] as const)('form submission %s feedback uses a %s live region', (state, role) => {
  render(
    <FormField theme="light" label="Product name" feedback={{ state, message: `Save ${state}` }}>
      <input />
    </FormField>,
  );
  expect(screen.getByRole(role)).toHaveTextContent(`Save ${state}`);
});
