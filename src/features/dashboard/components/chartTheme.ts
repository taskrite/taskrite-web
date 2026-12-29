// Chart palette and tooltip style, kept apart from the recharts module so importing them never pulls
// recharts (~330 KB) into a page's own chunk. The charts themselves load through LazyDashboardCharts.
export const chartColors = {
  created: '#6388e8',
  open: '#6388e8',
  completed: '#65b6a4',
  attention: '#d7aa64',
  danger: '#dc7373',
  neutral: '#94a3b8',
};
export function chartTooltip(theme: 'light' | 'dark') {
  return {
    borderRadius: 8,
    border: `1px solid ${theme === 'dark' ? '#334155' : '#e2e8f0'}`,
    background: theme === 'dark' ? '#0f172a' : '#fff',
    color: theme === 'dark' ? '#f8fafc' : '#0f172a',
    fontSize: 12,
  };
}
