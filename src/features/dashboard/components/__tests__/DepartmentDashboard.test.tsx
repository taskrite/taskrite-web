import { getT } from '@/i18n';
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { DepartmentDashboardV2 } from '../DepartmentDashboard';
import { buildDashboardCopy } from '../../utils/dashboardCopy';
import { buildDefaultPreferences } from '../../utils/departmentDashboardModel';
import type { DashboardWidgetPreference } from '../../types';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  Link: ({ to, children, ...props }: { to: string; children?: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
jest.mock('react-grid-layout', () => ({
  verticalCompactor: jest.requireActual('react-grid-layout').verticalCompactor,
  ResponsiveGridLayout: ({ children, dragConfig, resizeConfig, layouts, onDragStop, onResizeStop }: any) => {
    const layout = [{ i: 'quick-actions', x: 0, y: 4, w: 6, h: 3 }];
    return (
      <div
        data-mobile-layout={JSON.stringify(layouts.xxs)}
        data-testid="grid"
        data-drag={String(dragConfig.enabled)}
        data-resize={String(resizeConfig.enabled)}
        data-cancel={dragConfig.cancel}
        data-mobile-summary-height={layouts.xxs.find((item: any) => item.i === 'personal-summary')?.h}
        data-desktop-layout={JSON.stringify(layouts.lg)}
      >
        {children}
        <button type="button" onClick={() => onDragStop(layout)}>
          Simulate drag stop
        </button>
        <button type="button" onClick={() => onResizeStop([{ ...layout[0], w: 6, h: 4 }])}>
          Simulate resize stop
        </button>
      </div>
    );
  },
}));

const department = { id: null, code: 'GENERAL', name: 'General' };
const preferences = buildDefaultPreferences(department, [], ['quick-actions']);

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as typeof ResizeObserver;
});

beforeEach(() => {
  mockNavigate.mockClear();
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 1300 } as DOMRect);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function renderDashboard(editing: boolean, onPreferencesChange = jest.fn()) {
  return render(
    <DepartmentDashboardV2
      theme="light"
      locale="en"
      copy={buildDashboardCopy('en')}
      activeDepartment={department}
      permissions={[]}
      accessibleWidgetKeys={['quick-actions']}
      preferences={preferences}
      dashboardData={null}
      viewModel={{} as any}
      editing={editing}
      onPreferencesChange={onPreferencesChange}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={jest.fn()}
      refreshing={false}
    />,
  );
}

test('enables the handle and updates draft coordinates when dragging ends', () => {
  const onChange = jest.fn<void, [DashboardWidgetPreference[]]>();
  renderDashboard(true, onChange);

  const grid = screen.getByTestId('grid');
  expect(grid).toHaveAttribute('data-drag', 'true');
  expect(grid).toHaveAttribute('data-resize', 'true');
  const handle = screen.getByRole('button', { name: 'Move Quick actions' });
  expect(handle.matches(grid.getAttribute('data-cancel')!)).toBe(false);

  fireEvent.click(screen.getByText('Simulate drag stop'));
  expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ widgetKey: 'quick-actions', x: 0, y: 4 })]);

  fireEvent.click(screen.getByText('Simulate resize stop'));
  expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ widgetKey: 'quick-actions', w: 6, h: 4 })]);
});

test('keeps grid interaction disabled outside customization', () => {
  const onChange = jest.fn();
  renderDashboard(false, onChange);
  expect(screen.getByTestId('grid')).toHaveAttribute('data-drag', 'false');
  expect(screen.getByTestId('grid')).toHaveAttribute('data-resize', 'false');
  expect(screen.queryByRole('button', { name: 'Move Quick actions' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Simulate drag stop'));
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: buildDashboardCopy('en').greeting })).toBeInTheDocument();
  expect(screen.queryByText('Preview')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'New task' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'New ticket' })).not.toBeInTheDocument();
});

test('does not persist narrow breakpoint coordinates as desktop positions', async () => {
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 800 } as DOMRect);
  const onChange = jest.fn();
  renderDashboard(true, onChange);
  await waitFor(() => expect(screen.getByTestId('grid')).toHaveAttribute('data-drag', 'false'));
  expect(screen.getByTestId('grid')).toHaveAttribute('data-resize', 'false');
  expect(screen.queryByRole('button', { name: 'Move Quick actions' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Simulate drag stop'));
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Settings for Quick actions' })).toBeInTheDocument();
});

test('gives stacked KPI cards enough height on narrow screens', () => {
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 320 } as DOMRect);
  render(
    <DepartmentDashboardV2
      theme="light"
      locale="en"
      copy={buildDashboardCopy('en')}
      activeDepartment={department}
      permissions={[]}
      accessibleWidgetKeys={['personal-summary']}
      preferences={buildDefaultPreferences(department, [], ['personal-summary'])}
      dashboardData={null}
      viewModel={{ todayTaskCount: 0, overdueTaskCount: 0 } as any}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={jest.fn()}
      refreshing={false}
    />,
  );
  expect(screen.getByTestId('grid')).toHaveAttribute('data-mobile-summary-height', '4');
});

test('retains a saved layout instead of applying default coordinates', () => {
  const savedPreferences = preferences.map(item => ({ ...item, x: 0, y: 11 }));
  render(
    <DepartmentDashboardV2
      theme="dark"
      locale="en"
      copy={buildDashboardCopy('en')}
      activeDepartment={department}
      permissions={[]}
      accessibleWidgetKeys={['quick-actions']}
      canOpenCalendar={false}
      preferences={savedPreferences}
      dashboardData={null}
      viewModel={{} as any}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={jest.fn()}
      refreshing={false}
    />,
  );

  const layout = JSON.parse(screen.getByTestId('grid').getAttribute('data-desktop-layout')!);
  expect(layout).toEqual([expect.objectContaining({ i: 'quick-actions', x: 0, y: 11 })]);
});

test('customization makes normal actions inert and hides unsupported sizes', () => {
  renderDashboard(true);
  fireEvent.click(screen.getByRole('button', { name: 'Open calendar' }));
  expect(mockNavigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Settings for Quick actions' }));
  expect(screen.getByRole('button', { name: 'Small' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Medium' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Large' })).not.toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('button', { name: 'Small' })).not.toBeInTheDocument();
});

test('menu size changes produce a compact layout draft', () => {
  const onChange = jest.fn();
  renderDashboard(true, onChange);
  fireEvent.click(screen.getByRole('button', { name: 'Settings for Quick actions' }));
  fireEvent.click(screen.getByRole('button', { name: 'Small' }));
  expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ widgetKey: 'quick-actions', w: 3, h: 3, y: 0 })]);
});

test.each([false, true])('mobile daily priority preserves a saved custom layout: %s', custom => {
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 350 } as DOMRect);
  const keys = ['personal-summary', 'my-work', 'quick-actions'];
  const saved = custom ? buildDefaultPreferences(department, [], keys) : [];
  const onChange = jest.fn();
  render(
    <DepartmentDashboardV2
      theme="light"
      locale="en"
      copy={buildDashboardCopy('en')}
      activeDepartment={department}
      permissions={[]}
      accessibleWidgetKeys={keys}
      preferences={saved}
      dashboardData={null}
      viewModel={{ attentionItems: [], personalSummary: {} } as any}
      editing={false}
      onPreferencesChange={onChange}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={jest.fn()}
      refreshing={false}
    />,
  );
  const layout = JSON.parse(screen.getByTestId('grid').getAttribute('data-mobile-layout')!);
  expect(layout[0].i).toBe('personal-summary');
  expect(onChange).not.toHaveBeenCalled();
});

test.each([
  { locale: 'en' as const, earlier: 'Move earlier', later: 'Move later', hide: 'Hide widget' },
  { locale: 'tr' as const, earlier: 'Daha önce göster', later: 'Daha sonra göster', hide: "Widget'ı gizle" },
])(
  'localizes widget actions and preserves reorder/hide/restore/save behavior in $locale',
  async ({ locale, earlier, later, hide }) => {
    const keys = ['personal-summary', 'quick-actions'];
    const initial = buildDefaultPreferences(department, [], keys);
    const save = jest.fn();
    const copy = buildDashboardCopy(locale);
    function Harness() {
      const [draft, setDraft] = React.useState(initial);
      return (
        <DepartmentDashboardV2
          theme={locale === 'tr' ? 'dark' : 'light'}
          locale={locale}
          copy={copy}
          activeDepartment={department}
          permissions={[]}
          accessibleWidgetKeys={keys}
          preferences={draft}
          dashboardData={null}
          viewModel={{ todayTaskCount: 0, overdueTaskCount: 0 } as any}
          editing
          onPreferencesChange={setDraft}
          hasUnsavedChanges
          onSaveLayout={() => save(draft)}
          onOpenTasks={jest.fn()}
          onOpenSupport={jest.fn()}
          onCustomize={jest.fn()}
          onRefresh={jest.fn()}
          refreshing={false}
        />
      );
    }
    render(<Harness />);
    const layout = () =>
      JSON.parse(screen.getByTestId('grid').getAttribute('data-desktop-layout')!) as Array<{ i: string }>;
    fireEvent.click(
      screen.getByRole('button', {
        name: getT(locale)('dashboardEnterprise.menu', {
          title: getT(locale)('dashboardEnterprise.widgets.quick-actions.title'),
        }),
      }),
    );
    expect(screen.getByRole('button', { name: later })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hide })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: earlier }));
    expect(layout().map(item => item.i)).toEqual(['quick-actions', 'personal-summary']);
    fireEvent.click(
      screen.getByRole('button', {
        name: getT(locale)('dashboardEnterprise.menu', {
          title: getT(locale)('dashboardEnterprise.widgets.quick-actions.title'),
        }),
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: later }));
    expect(layout().map(item => item.i)).toEqual(['personal-summary', 'quick-actions']);
    fireEvent.click(
      screen.getByRole('button', {
        name: getT(locale)('dashboardEnterprise.menu', {
          title: getT(locale)('dashboardEnterprise.widgets.quick-actions.title'),
        }),
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: hide }));
    expect(layout().map(item => item.i)).toEqual(['personal-summary']);
    const panel = screen.getByRole('complementary', { name: getT(locale)('dashboardEnterprise.panel.title') });
    fireEvent.click(
      within(panel).getByRole('switch', {
        name: getT(locale)('dashboardEnterprise.panel.show', {
          title: getT(locale)('dashboardEnterprise.widgets.quick-actions.title'),
        }),
      }),
    );
    expect(layout().map(item => item.i)).toContain('quick-actions');
    fireEvent.click(screen.getByRole('button', { name: copy.saveChanges }));
    expect(save).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ widgetKey: 'quick-actions', isVisible: true }),
        expect.objectContaining({ widgetKey: 'personal-summary', isVisible: true }),
      ]),
    );
  },
);

test.each(['light', 'dark'] as const)('Finance department does not suppress authorized task KPIs: %s', theme => {
  const keys = ['personal-summary', 'my-work', 'delivery-rhythm', 'support-queue', 'department-insights'];
  const recommended = ['personal-summary', 'support-queue', 'department-insights'];
  const data = {
    capabilities: ['dashboard.tasks.view', 'dashboard.support.view'],
    totalTasks: 12,
    completedTasks: 3,
    myOpenTaskCount: 9,
    openSupportTickets: 2,
    criticalTickets: 1,
    totalHours: 2.5,
    slaObservationCount: 0,
    departmentBreakdown: [{ departmentId: 2, name: 'Finance inbox', openRequests: 2 }],
    attentionSummary: { unassignedTickets: 1 },
  } as any;
  render(
    <DepartmentDashboardV2
      theme={theme}
      locale="en"
      copy={buildDashboardCopy('en')}
      activeDepartment={{ id: 2, name: 'Localized Finance', code: 'FINANCE' }}
      permissions={[]}
      accessibleWidgetKeys={keys}
      recommendedWidgetKeys={recommended}
      preferences={[]}
      dashboardData={data}
      viewModel={{ attentionItems: [] } as any}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={jest.fn()}
      refreshing={false}
    />,
  );
  expect(screen.getByText('My open work')).toBeInTheDocument();
  expect(screen.getByText('Completed by me')).toBeInTheDocument();
  expect(screen.getByText('Developer')).toBeInTheDocument();
  expect(document.querySelector('[data-widget-key="my-work"]')).toBeNull();
  expect(screen.queryByText('Resolution SLA compliance')).not.toBeInTheDocument();
  expect(screen.getByText('Additional indicators need eligible records.')).toBeInTheDocument();
  expect(screen.queryByText('0%')).not.toBeInTheDocument();
});

test('a forged saved widget preference cannot override current server eligibility', () => {
  render(
    <DepartmentDashboardV2
      theme="light"
      locale="en"
      copy={buildDashboardCopy('en')}
      activeDepartment={{ id: 1, name: 'CTO', code: 'ADMINISTRATION' }}
      permissions={['admin']}
      accessibleWidgetKeys={['quick-actions']}
      preferences={[{ widgetKey: 'my-work', isVisible: true, position: 0 }]}
      dashboardData={null}
      viewModel={{} as any}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={jest.fn()}
      refreshing={false}
    />,
  );
  expect(document.querySelector('[data-widget-key="my-work"]')).toBeNull();
  expect(screen.queryByRole('button', { name: 'New task' })).not.toBeInTheDocument();
});

test.each(['tr', 'en'] as const)(
  'customize panel toggles widgets, sets widths and explains role-scoped widgets: %s',
  async locale => {
    const keys = ['quick-actions', 'my-work'];
    const copy = buildDashboardCopy(locale),
      t = getT(locale);
    let latest: DashboardWidgetPreference[] = [];
    function Harness() {
      const [draft, setDraft] = React.useState(
        buildDefaultPreferences(department, [], keys).map(item => ({
          ...item,
          isVisible: item.widgetKey === 'quick-actions',
        })),
      );
      latest = draft;
      return (
        <DepartmentDashboardV2
          theme={locale === 'tr' ? 'dark' : 'light'}
          locale={locale}
          copy={copy}
          activeDepartment={{ ...department, code: 'OTHER' }}
          permissions={[]}
          accessibleWidgetKeys={keys}
          preferences={draft}
          dashboardData={null}
          viewModel={{} as any}
          editing
          onPreferencesChange={setDraft}
          onOpenTasks={jest.fn()}
          onOpenSupport={jest.fn()}
          onCustomize={jest.fn()}
          onRefresh={jest.fn()}
          refreshing={false}
        />
      );
    }
    render(<Harness />);
    const panel = screen.getByRole('complementary', { name: t('dashboardEnterprise.panel.title') });
    const myWork = within(panel).getByRole('switch', {
      name: t('dashboardEnterprise.panel.show', { title: t('dashboardEnterprise.widgets.my-work.title') }),
    });
    expect(myWork).not.toBeChecked();
    expect(within(panel).queryByText(t('dashboardEnterprise.widgets.team-capacity.title'))).not.toBeInTheDocument();
    expect(
      within(panel).getByText(t('dashboardEnterprise.widgets.team-weekly.title'), { exact: false }),
    ).toBeInTheDocument();
    fireEvent.click(myWork);
    expect(latest.find(item => item.widgetKey === 'my-work')?.isVisible).toBe(true);
    const widths = within(panel).getByRole('radiogroup', {
      name: t('dashboardEnterprise.panel.widthOf', { title: t('dashboardEnterprise.widgets.my-work.title') }),
    });
    fireEvent.click(within(widths).getByRole('radio', { name: t('dashboardEnterprise.panel.widths.12') }));
    expect(latest.find(item => item.widgetKey === 'my-work')?.w).toBe(12);
    expect(within(widths).getByRole('radio', { name: t('dashboardEnterprise.panel.widths.12') })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    fireEvent.click(within(panel).getByRole('button', { name: t('dashboardEnterprise.panel.close') }));
    expect(screen.queryByRole('complementary', { name: t('dashboardEnterprise.panel.title') })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: t('dashboardEnterprise.panel.open') }));
    expect(screen.getByRole('complementary', { name: t('dashboardEnterprise.panel.title') })).toBeInTheDocument();
  },
);

test('period control offers only this week and last week', () => {
  const onPeriod = jest.fn();
  render(
    <DepartmentDashboardV2
      theme="light"
      locale="tr"
      copy={buildDashboardCopy('tr')}
      activeDepartment={department}
      permissions={[]}
      accessibleWidgetKeys={['my-work']}
      preferences={[]}
      dashboardData={null}
      viewModel={{} as any}
      period="week"
      onPeriodChange={onPeriod}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={jest.fn()}
      refreshing={false}
    />,
  );
  const group = screen.getByRole('radiogroup', { name: 'Dönem' });
  expect(
    within(group)
      .getAllByRole('radio')
      .map(radio => radio.textContent),
  ).toEqual(['Bu hafta', 'Geçen hafta']);
  fireEvent.click(within(group).getByRole('radio', { name: 'Geçen hafta' }));
  expect(onPeriod).toHaveBeenCalledWith('lastweek');
});

test('header shows a live status line and an icon refresh with the last update time', () => {
  const keys = ['my-work'];
  const data = {
    capabilities: ['dashboard.tasks.view'],
    personalWork: { open: 4, overdue: 1, dueToday: 0, upcoming: 0, highPriority: 0, completedInPeriod: 2 },
    sprintDataAvailable: true,
    activeSprints: [{ id: 14, name: 'Sprint 14', remainingDays: 5, totalTasks: 10, completedTasks: 3 }],
  } as any;
  const onRefresh = jest.fn();
  render(
    <DepartmentDashboardV2
      theme="light"
      locale="tr"
      copy={buildDashboardCopy('tr')}
      activeDepartment={{ id: 1, name: 'Genel', code: 'GENERAL' }}
      permissions={[]}
      accessibleWidgetKeys={keys}
      recommendedWidgetKeys={keys}
      preferences={[]}
      dashboardData={data}
      viewModel={{ attentionItems: [] } as any}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={onRefresh}
      refreshing={false}
    />,
  );
  expect(screen.getByText('4 açık işiniz var, 1 tanesi gecikmiş · Sprint 14: 5 gün kaldı')).toBeInTheDocument();
  expect(screen.getByText('Az önce güncellendi')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Yenile' }));
  expect(onRefresh).toHaveBeenCalledTimes(1);
});

test('header create menu holds the quick actions and replaces the widget outside customize mode', () => {
  const keys = ['quick-actions', 'my-work'];
  const prefs = [{ widgetKey: 'quick-actions', isVisible: true, position: 1, x: 0, y: 0, w: 6, h: 2 }];
  const props = {
    theme: 'light' as const,
    locale: 'en' as const,
    copy: buildDashboardCopy('en'),
    activeDepartment: { id: 1, name: 'General', code: 'GENERAL' },
    permissions: [],
    accessibleWidgetKeys: keys,
    recommendedWidgetKeys: keys,
    preferences: prefs,
    dashboardData: { capabilities: ['dashboard.tasks.view'] } as any,
    viewModel: { attentionItems: [] } as any,
    onOpenTasks: jest.fn(),
    onOpenSupport: jest.fn(),
    onCustomize: jest.fn(),
    onRefresh: jest.fn(),
    refreshing: false,
    taskCreateHref: '/crm/task-management?create=1',
  };
  const { rerender } = render(<DepartmentDashboardV2 {...props} />);
  expect(document.querySelector('[data-widget-key="quick-actions"]')).toBeNull();
  const trigger = screen.getByRole('button', { name: 'Create' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(trigger);
  const menu = screen.getByRole('menu', { name: 'Create' });
  expect(
    within(menu)
      .getAllByRole('menuitem')
      .map(item => item.textContent),
  ).toEqual(['New task', 'Open calendar']);
  expect(within(menu).getAllByRole('menuitem')[0]).toHaveFocus();
  fireEvent.keyDown(menu, { key: 'ArrowDown' });
  expect(within(menu).getAllByRole('menuitem')[1]).toHaveFocus();
  fireEvent.keyDown(menu, { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'New task' }));
  expect(mockNavigate).toHaveBeenCalledWith('/crm/task-management?create=1');
  rerender(<DepartmentDashboardV2 {...props} editing />);
  expect(document.querySelector('[data-widget-key="quick-actions"]')).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'Create' })).toBeNull();
});
