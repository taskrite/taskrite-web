import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import TimeEntryModal from '@/features/task-management/components/time-tracking/TimeEntryModal';
import { TaskPickerModal } from '@/features/group-chat/components/composer/SharePickerModals';
import { ChatImageLightbox } from '@/features/group-chat/components/media/ChatImageLightbox';

expect.extend(toHaveNoViolations);

// Dialogs that used to be plain click-to-close divs: they now expose dialog semantics,
// close on Escape and take focus. axe checks the rendered markup (no colour-contrast in jsdom).
describe('dialog accessibility', () => {
  test('time entry dialog is labelled and keyboard-closable', async () => {
    const onClose = jest.fn();
    const { container } = render(
      <TimeEntryModal
        form={{
          task: 'Review',
          category: 'development' as never,
          date: '2026-11-23',
          notes: '',
          startTime: '09:00',
          endTime: '10:00',
        }}
        loading={false}
        theme="dark"
        locale="en"
        t={key => (key === 'taskManagement.timeEntryTitle' ? 'Log time' : key)}
        formatTime={hours => `${hours}h`}
        calculateHours={() => 1}
        onChange={jest.fn()}
        onClose={onClose}
        onSave={jest.fn()}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Log time' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  test('share picker keeps focus inside and passes axe', async () => {
    const onClose = jest.fn();
    const { container } = render(
      <TaskPickerModal
        tasks={[]}
        search=""
        isDark={false}
        locale="en"
        onSearchChange={jest.fn()}
        onClose={onClose}
        onSelectTask={jest.fn()}
      />,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName();
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(await axe(container)).toHaveNoViolations();
  });
  test('chat image preview is a labelled dialog that closes on Escape', async () => {
    const close = jest.fn();
    const { container } = render(
      <ChatImageLightbox
        lightboxUrl="blob:preview"
        lightboxName="diagram.png"
        locale="en"
        t={key => (key === 'groupChat.download' ? 'Download' : key)}
        closeLightbox={close}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'diagram.png' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
    expect(await axe(container)).toHaveNoViolations();
  });
});
