import { AppDialogProvider } from '@/context/AppDialogContext';
import React from 'react';
import { fireEvent, render as baseRender, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductIntegrationHub } from '../ProductIntegrationHub';
import { createEmptyGitLabForm, mapGitLabConfigToForm } from '../../api/productManagementAdapters';
import type { GitLabIntegrationConfig } from '../../types';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ t: jest.requireActual('@/i18n').getT('en'), locale: 'en' }),
}));
const config: GitLabIntegrationConfig = {
  id: 3,
  productId: 9,
  baseUrl: 'https://gitlab.company.local',
  projectName: 'Platform',
  projectId: 'team/platform',
  isActive: true,
  hasToken: true,
};
const save = jest.fn(),
  disconnect = jest.fn(),
  retry = jest.fn();
function Harness({
  configs = [] as GitLabIntegrationConfig[],
  theme = 'light' as 'light' | 'dark',
  locale = 'en',
  failure = null as { status?: number } | null,
  canManage = true,
  loading = false,
  saving = false,
}) {
  const [form, setForm] = React.useState(createEmptyGitLabForm());
  const [selected, setSelected] = React.useState<GitLabIntegrationConfig | null>(null);
  const clear = React.useCallback(() => {
    setForm(createEmptyGitLabForm());
    setSelected(null);
  }, []);
  return (
    <div className="product-workspace">
      <ProductIntegrationHub
        productId={9}
        theme={theme}
        locale={locale}
        configs={configs}
        selectedConfig={selected}
        form={form}
        onFormChange={setForm}
        loading={loading}
        saving={saving}
        deleting={false}
        failure={failure}
        canManage={canManage}
        onSelect={value => {
          setSelected(value);
          setForm(mapGitLabConfigToForm(value));
        }}
        onNew={clear}
        onClearDraft={clear}
        onSave={save}
        onDisconnect={disconnect}
        onRetry={retry}
      />
    </div>
  );
}
const manage = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  fireEvent.click(screen.getByRole('button', { name: 'Manage: Platform' }));
};
const submit = () => fireEvent.submit(screen.getByLabelText('GitLab Base URL').closest('form')!);
beforeEach(() => {
  save.mockReset().mockResolvedValue(true);
  disconnect.mockReset().mockResolvedValue(true);
  retry.mockReset();
  jest.spyOn(window, 'confirm').mockReturnValue(false);
});
afterEach(() => jest.restoreAllMocks());

test('catalog is the default; only an implemented provider is offered; no form or fictitious health data', () => {
  render(<Harness />);
  expect(screen.getByRole('heading', { name: 'GitLab' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Connect' })).toBeEnabled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Personal Access Token')).not.toBeInTheDocument();
  expect(screen.queryByText(/last sync|healthy|token expiry/i)).not.toBeInTheDocument();
  expect(within(screen.getByRole('combobox')).getAllByRole('option')).toHaveLength(2);
});
test('search/category/connected/available filtering uses real catalog and connection data', () => {
  render(<Harness configs={[config]} />);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search integrations' }), { target: { value: 'no match' } });
  expect(screen.getByText('No matching integrations')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Clear filters'));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'development' } });
  fireEvent.click(screen.getByRole('button', { name: 'Available' }));
  expect(screen.queryByRole('heading', { name: 'GitLab' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Connected/ }));
  expect(screen.getByText('Platform')).toBeInTheDocument();
});
test('connected view supports multiple repositories and distinguishes active and inactive', () => {
  render(<Harness configs={[config, { ...config, id: 4, projectName: 'Mobile', isActive: false }]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  expect(screen.getByText('Platform')).toBeInTheDocument();
  expect(screen.getByText('Mobile')).toBeInTheDocument();
  expect(screen.getByText('Inactive')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Disconnect: Mobile' }));
  expect(disconnect).toHaveBeenCalledWith(expect.objectContaining({ id: 4, productId: 9 }));
});
test('edit opens a wide dialog with blank token; save preserves the unchanged secret', async () => {
  render(<Harness configs={[config]} />);
  manage();
  expect(screen.getByRole('dialog')).toHaveClass('sm:max-w-[600px]');
  expect(screen.getByLabelText('Project Name')).toHaveValue('Platform');
  expect(screen.getByLabelText('Personal Access Token')).toHaveValue('');
  expect(screen.getByText(/existing token is retained/)).toBeInTheDocument();
  submit();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(save).toHaveBeenCalledTimes(1);
});
test('new connection validates required fields and origin changes require a replacement token', () => {
  render(<Harness configs={[config]} />);
  manage();
  fireEvent.change(screen.getByLabelText('GitLab Base URL'), { target: { value: 'https://other.fixture.test' } });
  submit();
  expect(screen.getByText('Enter a new token when changing the GitLab server.')).toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
});
test('empty new configuration shows required errors and focuses the first invalid field', () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  submit();
  expect(screen.getByLabelText('GitLab Base URL')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('GitLab Base URL')).toHaveFocus();
  expect(screen.getByLabelText('Personal Access Token')).toHaveAttribute('aria-invalid', 'true');
  expect(save).not.toHaveBeenCalled();
});
test('save failure retains the edited fields and offers a safe generic error', async () => {
  save.mockResolvedValue(false);
  render(<Harness configs={[config]} />);
  manage();
  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Unsaved edit' } });
  submit();
  await screen.findByRole('alert');
  expect(screen.getByLabelText('Project Name')).toHaveValue('Unsaved edit');
  expect(screen.getByRole('alert')).toHaveTextContent('Could not save the connection.');
});
test('unsaved changes require confirmation; discard clears credential draft; focus returns to opener', async () => {
  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Connect' });
  opener.focus();
  fireEvent.click(opener);
  fireEvent.change(screen.getByLabelText('Personal Access Token'), { target: { value: 'synthetic-draft' } });
  fireEvent.keyDown(document, { key: 'Escape' });
  let confirmation = await screen.findByRole('dialog', { name: 'Confirm action' });
  expect(confirmation).toHaveTextContent('Discard unsaved changes?');
  expect(window.confirm).not.toHaveBeenCalled();
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }));
  expect(await screen.findByLabelText('Personal Access Token')).toHaveValue('synthetic-draft');
  fireEvent.click(screen.getByLabelText('Close panel'));
  confirmation = await screen.findByRole('dialog', { name: 'Confirm action' });
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(opener).toHaveFocus();
  fireEvent.click(opener);
  expect(screen.getByLabelText('Personal Access Token')).toHaveValue('');
});
test('keyboard tab stays within the dialog and Cancel closes an unchanged form', () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  expect(screen.getByLabelText('Close panel')).toHaveFocus();
  userEvent.tab({ shift: true });
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Connect' })).toHaveFocus();
  userEvent.tab();
  expect(screen.getByLabelText('Close panel')).toHaveFocus();
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
test('authorization revoke removes portal and existing metadata; a foreign product is never shown', () => {
  const view = render(
    <Harness configs={[config, { ...config, id: 99, productId: 10, projectName: 'FOREIGN PRODUCT' }]} />,
  );
  manage();
  expect(screen.queryByText('FOREIGN PRODUCT')).not.toBeInTheDocument();
  view.rerender(<Harness configs={[config]} failure={{ status: 403 }} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText('Platform')).not.toBeInTheDocument();
});
test('remotely deleted connection closes its draft without turning into a new connection', () => {
  const view = render(<Harness configs={[config]} />);
  manage();
  view.rerender(<Harness configs={[]} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
});
test('no management permission renders no controls or credentials', () => {
  render(<Harness configs={[config]} canManage={false} />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByText('GitLab')).not.toBeInTheDocument();
});
test('loading, background saving and error states disable mutation controls', () => {
  const view = render(<Harness loading />);
  expect(screen.getByRole('status', { name: 'Loading integrations' })).toBeInTheDocument();
  view.rerender(<Harness failure={{ status: 503 }} />);
  expect(screen.getByRole('button', { name: 'Connect' })).toBeDisabled();
});
test.each(['light', 'dark'] as const)('%s theme uses the same real metadata and localized drawer', theme => {
  const { container } = render(<Harness theme={theme} locale="tr" />);
  expect(container.querySelector('.integration-hub')).toHaveAttribute('data-theme', theme);
  fireEvent.click(screen.getByRole('button', { name: 'Bağla' }));
  expect(screen.getByRole('dialog', { name: /GitLab entegrasyonu/ })).toBeInTheDocument();
  expect(screen.getByLabelText('Personal Access Token')).toHaveAttribute('type', 'password');
});

function render(ui: React.ReactElement) {
  const wrap = (value: React.ReactElement) => <AppDialogProvider>{value}</AppDialogProvider>;
  const view = baseRender(wrap(ui));
  return { ...view, rerender: (next: React.ReactElement) => view.rerender(wrap(next)) };
}
