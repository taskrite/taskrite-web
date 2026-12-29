import Close from '@/components/icons/material/Close';
import CalendarTodayOutlined from '@/components/icons/material/CalendarTodayOutlined';
import React from 'react';
import { DialogTitle, Description } from '@headlessui/react';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
export default function CalendarDialog({
  theme,
  open,
  title,
  onClose,
  busy,
  children,
  footer,
  closeLabel,
  calendarLabel,
}: {
  theme: 'light' | 'dark';
  open: boolean;
  title: string;
  onClose: () => void;
  busy: boolean;
  children: React.ReactNode;
  footer: React.ReactNode;
  closeLabel: string;
  calendarLabel: string;
}) {
  return (
    <EnterpriseModal
      open={open}
      theme={theme}
      busy={busy}
      onClose={onClose}
      ariaLabel={title}
      className={`calendar-workspace calendar-plan-dialog ${theme === 'dark' ? 'calendar-dark' : ''}`}
    >
      <header>
        <span className="calendar-dialog-icon" aria-hidden="true">
          <CalendarTodayOutlined fontSize="small" />
        </span>
        <div>
          <Description className="calendar-muted">TaskRite · {calendarLabel}</Description>
          <DialogTitle>{title}</DialogTitle>
        </div>
        <EnterpriseButton
          theme={theme}
          variant="ghost"
          size="touch"
          aria-label={closeLabel}
          disabled={busy}
          onClick={onClose}
        >
          <Close fontSize="small" />
        </EnterpriseButton>
      </header>
      <div className="calendar-plan-content">{children}</div>
      <footer>{footer}</footer>
    </EnterpriseModal>
  );
}
