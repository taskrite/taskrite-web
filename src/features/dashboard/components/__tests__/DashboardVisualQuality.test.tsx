import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { DepartmentDashboardV2 } from '../DepartmentDashboard';
import { buildDashboardCopy } from '../../utils/dashboardCopy';
import { dashboardVisualFixture, visualScenarios } from '../../__fixtures__/visualFixtures';
import { CompactRecentActivity } from '../CompactRecentActivity';

let mockWidth = 1640;
let mockGeometry: any[] = [];
let mockColumns = 12,
  mockRowHeight = 48;
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../LazyDashboardCharts', () => ({
  TeamWeeklyChart: () => (
    <div role="img" data-testid="team-weekly-chart" aria-label="Synthetic team weekly chart model" />
  ),
  WorkDonut: ({ entries, total }: any) => (
    <div role="img" data-testid="donut" aria-label={`Synthetic donut model: ${total}`}>
      <span>{entries.map((item: any) => `${item.name}: ${item.value}`).join(', ')}</span>
    </div>
  ),
  DeliveryChart: () => <div role="img" data-testid="activity-chart" aria-label="Synthetic activity chart model" />,
  WorkloadChart: () => <div role="img" data-testid="workload-chart" aria-label="Synthetic workload chart model" />,
}));
jest.mock('react-grid-layout', () => ({
  verticalCompactor: jest.requireActual('react-grid-layout').verticalCompactor,
  ResponsiveGridLayout: ({ children, layouts, width, rowHeight, dragConfig, breakpoints }: any) => {
    const breakpoint =
      width >= breakpoints.lg
        ? 'lg'
        : width >= breakpoints.md
          ? 'md'
          : width >= breakpoints.sm
            ? 'sm'
            : width >= breakpoints.xs
              ? 'xs'
              : 'xxs';
    mockGeometry = layouts[breakpoint];
    mockColumns = ({ lg: 12, md: 8, sm: 6, xs: 4, xxs: 2 } as Record<string, number>)[breakpoint];
    mockRowHeight = rowHeight;
    return (
      <div data-testid="visual-grid" data-drag={String(dragConfig.enabled)} data-row-height={rowHeight}>
        {children}
      </div>
    );
  },
}));
beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as typeof ResizeObserver;
});
beforeEach(() => {
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const key = this.closest('[data-widget-key]')?.getAttribute('data-widget-key');
    const item = mockGeometry.find(row => row.i === key);
    return {
      width: item ? ((mockWidth + 12) / mockColumns) * item.w - 12 : mockWidth,
      height: item ? mockRowHeight * item.h + 12 * (item.h - 1) : 800,
      top: 0,
      left: 0,
      right: mockWidth,
      bottom: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect;
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  mockGeometry = [];
});
function Fixture({
  scenario,
  theme = 'light',
  editing = false,
  onChange = jest.fn(),
}: {
  scenario: (typeof visualScenarios)[number];
  theme?: 'light' | 'dark';
  editing?: boolean;
  onChange?: (value: any) => void;
}) {
  const fixture = dashboardVisualFixture(scenario);
  return (
    <DepartmentDashboardV2
      theme={theme}
      locale="en"
      copy={buildDashboardCopy('en')}
      activeDepartment={fixture.department}
      permissions={[]}
      accessibleWidgetKeys={fixture.keys}
      recommendedWidgetKeys={fixture.keys}
      preferences={fixture.preferences}
      dashboardData={fixture.data}
      viewModel={{ attentionItems: [] } as any}
      rowHeight={48}
      contentDefaultLayout={!editing}
      editing={editing}
      onPreferencesChange={onChange}
      onOpenTasks={jest.fn()}
      onOpenSupport={jest.fn()}
      onCustomize={jest.fn()}
      onRefresh={jest.fn()}
      refreshing={false}
    />
  );
}

describe.each(['light', 'dark'] as const)(
  '%s structural rendering (chart/grid adapters mocked, not visual browser acceptance)',
  theme => {
    test.each(
      visualScenarios.flatMap(scenario => [1920, 1440, 1280, 1024, 768, 390].map(viewport => ({ scenario, viewport }))),
    )('$scenario at $viewport px', ({ scenario, viewport }) => {
      mockWidth = viewport >= 1024 ? viewport - 280 : viewport - 32;
      render(<Fixture scenario={scenario} theme={theme} />);
      expect(screen.getByTestId('visual-grid')).toHaveAttribute('data-row-height', '48');
      expect(screen.queryAllByRole('alert')).toHaveLength(0);
      expect(screen.queryByText('Unavailable')).not.toBeInTheDocument();
      expect(screen.queryByText('NaN')).not.toBeInTheDocument();
      if (scenario === 'empty') {
        expect(screen.queryByTestId('donut')).not.toBeInTheDocument();
        expect(screen.queryByTestId('activity-chart')).not.toBeInTheDocument();
        expect(screen.getByText('No work activity yet')).toBeInTheDocument();
      } else if (scenario === 'support-only') {
        expect(document.querySelector('[data-widget-key="my-work"]')).toBeNull();
        expect(document.querySelector('[data-widget-key="delivery-rhythm"]')).toBeNull();
        expect(screen.queryByRole('button', { name: 'New task' })).not.toBeInTheDocument();
      } else {
        expect(screen.getByTestId('donut')).toBeInTheDocument();
        if (scenario === 'single') expect(screen.queryByTestId('activity-chart')).not.toBeInTheDocument();
        else expect(screen.getByTestId('activity-chart')).toBeInTheDocument();
      }
      if (scenario === 'administration') expect(screen.getByTestId('workload-chart')).toBeInTheDocument();
      expect(screen.queryByText('Records created in the selected period')).not.toBeInTheDocument();
    });
  },
);

test('default rendering never changes visibility or persists geometry automatically', () => {
  const change = jest.fn();
  render(<Fixture scenario="medium" onChange={change} />);
  expect(change).not.toHaveBeenCalled();
});

test('customization still exposes hide, size and move controls while widget actions are inert', () => {
  mockWidth = 1640;
  render(<Fixture scenario="medium" editing />);
  expect(screen.getByTestId('visual-grid')).toHaveAttribute('data-drag', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Settings for Quick actions' }));
  expect(screen.getByRole('button', { name: 'Small' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Hide widget' })).toBeInTheDocument();
  expect(document.querySelector('[data-widget-key="quick-actions"] [inert]')).not.toBeNull();
});

test('recent activity shows a bounded preview and expands only authorized updates', () => {
  const { data } = dashboardVisualFixture('dense');
  data.recentActivities[0].occurredAt = '2026-10-24T09:00:00';
  render(
    <CompactRecentActivity
      data={data}
      theme="dark"
      locale="tr"
      copy={buildDashboardCopy('tr')}
      showTaskMetrics
      showSupport={false}
    />,
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  expect(screen.getByText('Synthetic work update 1').closest('li')).toHaveTextContent('Görev güncellendi');
  expect(screen.getByText('Synthetic work update 1').closest('li')?.querySelector('time')).toHaveAttribute(
    'datetime',
    '2026-10-24T06:00:00.000Z',
  );
  expect(screen.queryByText('Synthetic work update 2')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '5 güncellemenin tümünü göster' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
  expect(screen.getByRole('button', { name: 'Daha az güncelleme göster' })).toHaveAttribute('aria-expanded', 'true');
});
