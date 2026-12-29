import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import ArrowOutwardOutlinedIcon from '@/components/icons/material/ArrowOutwardOutlined';
import AssignmentOutlinedIcon from '@/components/icons/material/AssignmentOutlined';
import CalendarMonthOutlinedIcon from '@/components/icons/material/CalendarMonthOutlined';
import SupportAgentOutlinedIcon from '@/components/icons/material/SupportAgentOutlined';
import type { DashboardCopy } from '../utils/dashboardCopy';

export function CompactQuickActions({
  copy,
  taskHref,
  ticketHref,
  canOpenCalendar,
  onNewTask,
}: {
  copy: DashboardCopy;
  taskHref?: string;
  ticketHref?: string;
  canOpenCalendar: boolean;
  onNewTask?: () => void;
}) {
  const navigate = useNavigate();
  const actions: Array<{ label: string; path?: string; icon: ReactNode; onSelect?: () => void }> = [
    { label: copy.newTask, path: taskHref, icon: <AssignmentOutlinedIcon />, onSelect: onNewTask },
    { label: copy.newTicket, path: ticketHref, icon: <SupportAgentOutlinedIcon /> },
    {
      label: copy.openCalendar,
      path: canOpenCalendar ? '/crm/calendar' : undefined,
      icon: <CalendarMonthOutlinedIcon />,
    },
  ];
  return (
    <section className="de-dashboard-card de-quick-actions">
      <h2>{copy.quickActions}</h2>
      <div>
        {actions.map(
          ({ path, label, icon, onSelect }) =>
            path && (
              <button type="button" key={path} onClick={() => (onSelect ? onSelect() : navigate(path))}>
                {icon}
                <span>{label}</span>
                <ArrowOutwardOutlinedIcon className="de-action-arrow" />
              </button>
            ),
        )}
      </div>
    </section>
  );
}
