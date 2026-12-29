import React from 'react';
import { createPortal } from 'react-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { chartColors, chartTooltip } from './chartTheme';

// Everything that imports recharts lives here; pages load it through LazyDashboardCharts.
function FloatingTooltip({
  active,
  payload,
  label,
  coordinate,
  theme,
  container,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ name?: unknown; value?: unknown; color?: string }>;
  label?: unknown;
  coordinate?: { x?: number; y?: number };
  theme: 'light' | 'dark';
  container: React.RefObject<HTMLDivElement | null>;
}) {
  if (!active || !payload?.length || !container.current) return null;
  const rect = container.current.getBoundingClientRect();
  return createPortal(
    <div
      role="tooltip"
      style={{
        ...chartTooltip(theme),
        position: 'fixed',
        zIndex: 100,
        pointerEvents: 'none',
        padding: '8px 12px',
        width: 220,
        maxWidth: 'calc(100vw - 16px)',
        left: Math.max(8, Math.min(window.innerWidth - 228, rect.left + (coordinate?.x ?? 0) + 12)),
        top: Math.max(8, Math.min(window.innerHeight - 110, rect.top + (coordinate?.y ?? 0) - 40)),
      }}
    >
      {label ? <strong className="mb-1 block">{String(label)}</strong> : null}
      {payload.map((entry, index) => (
        <div key={index} className="flex items-start justify-between gap-3">
          <span className="min-w-0 break-words">{String(entry.name)}</span>
          <strong className="shrink-0 tabular-nums">{String(entry.value)}</strong>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function WorkDonut({
  entries,
  theme,
  total,
  label,
}: {
  entries: Array<{ name: string; value: number; color: string }>;
  theme: 'light' | 'dark';
  total: string;
  label: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className="relative h-full min-h-[80px] w-full"
      role="img"
      aria-label={`${label}: ${total}. ${entries.map(entry => `${entry.name}: ${entry.value}`).join(', ')}`}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <PieChart accessibilityLayer>
          <Pie
            data={entries}
            dataKey="value"
            nameKey="name"
            innerRadius="72%"
            outerRadius="94%"
            paddingAngle={entries.length > 1 ? 4 : 0}
            cornerRadius={3}
            stroke="none"
            isAnimationActive={false}
          >
            {entries.map(entry => (
              <Cell key={entry.name} fill={entry.color || chartColors.created} />
            ))}
          </Pie>
          <Tooltip content={props => <FloatingTooltip {...props} label={undefined} theme={theme} container={ref} />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <strong className="text-2xl font-semibold tabular-nums">{total}</strong>
        <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
      </div>
    </div>
  );
}

export function WorkloadChart({
  entries,
  theme,
  labels,
}: {
  entries: Array<{ name: string; tasks: number; completed: number; open: number }>;
  theme: 'light' | 'dark';
  labels: { open: string; created: string; completed: string };
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const muted = theme === 'dark' ? '#94a3b8' : '#64748b';
  return (
    <div
      ref={ref}
      style={{ height: Math.max(88, entries.length * 30 + 20) }}
      role="img"
      aria-label={entries
        .map(
          entry =>
            `${entry.name}: ${labels.open} ${entry.open}, ${labels.completed} ${entry.completed}, ${labels.created} ${entry.tasks}`,
        )
        .join('; ')}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          layout="vertical"
          data={entries}
          margin={{ top: 0, bottom: 0, left: 0, right: 12 }}
          barGap={3}
          accessibilityLayer
        >
          <CartesianGrid horizontal={false} stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'} strokeDasharray="3 3" />
          <XAxis
            type="number"
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: muted }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={85}
            axisLine={false}
            tickLine={false}
            tick={({ x, y, payload }) => (
              <text x={x} y={y} dy={4} textAnchor="end" fontSize={11} fill={muted}>
                <title>{payload.value}</title>
                {payload.value.length > 12 ? `${payload.value.slice(0, 11)}…` : payload.value}
              </text>
            )}
          />
          <Tooltip
            content={props => {
              const total = props.payload?.[0]?.payload?.tasks;
              const payload =
                typeof total === 'number' ? [...props.payload, { name: labels.created, value: total }] : props.payload;
              return <FloatingTooltip {...props} payload={payload} theme={theme} container={ref} />;
            }}
            cursor={{ fill: theme === 'dark' ? '#1e293b' : '#f1f5f9' }}
          />
          <Bar
            dataKey="open"
            name={labels.open}
            stackId="workload"
            fill={chartColors.open}
            maxBarSize={11}
            isAnimationActive={false}
          />
          <Bar
            dataKey="completed"
            name={labels.completed}
            stackId="workload"
            fill={chartColors.completed}
            maxBarSize={11}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DeliveryChart({
  entries,
  theme,
  createdLabel,
  completedLabel,
  formatDate,
}: {
  entries: Array<{ day: string; date?: string; created: number; completed: number }>;
  theme: 'light' | 'dark';
  createdLabel: string;
  completedLabel: string;
  formatDate: (value: string) => string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const muted = theme === 'dark' ? '#94a3b8' : '#64748b';
  return (
    <div
      ref={ref}
      className="h-full min-h-0"
      role="img"
      aria-label={entries
        .map(entry => `${entry.day}: ${createdLabel} ${entry.created}, ${completedLabel} ${entry.completed}`)
        .join('; ')}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={entries}
          margin={{ top: 8, right: 4, left: -10, bottom: 0 }}
          barGap={3}
          barCategoryGap="28%"
          accessibilityLayer
        >
          <CartesianGrid vertical={false} stroke={theme === 'dark' ? '#334155' : '#e2e8f0'} strokeOpacity={0.5} />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 11, fill: muted }}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
            tickMargin={9}
          />
          <YAxis
            tick={{ fontSize: 11, fill: muted }}
            tickCount={3}
            axisLine={false}
            tickLine={false}
            width={32}
            allowDecimals={false}
            domain={[0, 'auto']}
          />
          <Tooltip
            content={props => (
              <FloatingTooltip
                {...props}
                label={formatDate(props.payload?.[0]?.payload?.date || String(props.label || ''))}
                theme={theme}
                container={ref}
              />
            )}
            cursor={{ stroke: muted, strokeDasharray: '3 3' }}
          />
          <Bar
            dataKey="created"
            name={createdLabel}
            fill="#6388e8"
            radius={[3, 3, 0, 0]}
            maxBarSize={18}
            isAnimationActive={false}
          />
          <Bar
            dataKey="completed"
            name={completedLabel}
            fill="#65b6a4"
            radius={[3, 3, 0, 0]}
            maxBarSize={18}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type TeamWeeklyRow = { label: string; weekStart: string; completedTasks: number; resolvedTickets: number };
export function TeamWeeklyChart({
  data,
  theme,
  tasksLabel,
  ticketsLabel,
  renderTooltip,
}: {
  data: TeamWeeklyRow[];
  theme: 'light' | 'dark';
  tasksLabel: string;
  ticketsLabel: string;
  renderTooltip: (row: TeamWeeklyRow | undefined, active: boolean | undefined) => React.ReactNode;
}) {
  const muted = theme === 'dark' ? '#94a3b8' : '#64748b';
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart
        data={data}
        margin={{ top: 8, right: 4, left: -8, bottom: 0 }}
        barGap={3}
        barCategoryGap="30%"
        accessibilityLayer
      >
        <CartesianGrid vertical={false} stroke={theme === 'dark' ? '#334155' : '#e2e8f0'} strokeOpacity={0.6} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} tickMargin={8} />
        <YAxis
          tick={{ fontSize: 11, fill: muted }}
          axisLine={false}
          tickLine={false}
          width={34}
          allowDecimals={false}
          domain={[0, 'auto']}
        />
        <Tooltip
          content={props =>
            renderTooltip(
              (props.payload as ReadonlyArray<{ payload?: TeamWeeklyRow }> | undefined)?.[0]?.payload,
              props.active,
            )
          }
          cursor={{ fill: theme === 'dark' ? '#1e293b' : '#f1f5f9' }}
        />
        <Bar
          dataKey="completedTasks"
          name={tasksLabel}
          fill={chartColors.created}
          radius={[3, 3, 0, 0]}
          maxBarSize={18}
          isAnimationActive={false}
        />
        <Bar
          dataKey="resolvedTickets"
          name={ticketsLabel}
          fill={chartColors.completed}
          radius={[3, 3, 0, 0]}
          maxBarSize={18}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
