import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import NewTicketModal, { type NewTicketFormState } from '../NewTicketModal';
import { translate } from '@/i18n';

jest.mock('@/components/ui/DatePicker', () => ({ DateInput: () => <input aria-label="Due date" /> }));

const emptyForm: NewTicketFormState = {
  title: '',
  description: '',
  priority: 'medium',
  toDepartment: '',
};

function renderModal(
  formData: NewTicketFormState,
  onSubmit = jest.fn(),
  onClose = jest.fn(),
  extras: Partial<React.ComponentProps<typeof NewTicketModal>> = {},
) {
  return render(
    <NewTicketModal
      availableDepartments={[{ id: 2, name: 'IT' }]}
      formData={formData}
      locale="en"
      modalField="border"
      modalLabel="text-slate-700"
      modalShell="bg-white"
      nativeOptionStyle={{}}
      nativeSelectThemeStyle={{}}
      onClose={onClose}
      onSubmit={onSubmit}
      setFormData={jest.fn()}
      t={key => key}
      userDepartmentId={1}
      userDepartmentName="Operations"
      {...extras}
    />,
  );
}

it('keeps one scrollable content area with fixed header and footer, and manages focus', () => {
  const onClose = jest.fn();
  const trigger = document.createElement('button');
  document.body.appendChild(trigger);
  trigger.focus();
  const { container, unmount } = renderModal(emptyForm, jest.fn(), onClose);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(document.getElementById('new-ticket-title')).toHaveFocus();
  expect(container.querySelectorAll('.overflow-y-auto')).toHaveLength(1);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
  unmount();
  expect(trigger).toHaveFocus();
  trigger.remove();
});

it('blocks dismissal and resubmission while saving and keeps API errors with the draft', () => {
  const submit = jest.fn(),
    close = jest.fn();
  renderModal({ ...emptyForm, title: 'Keep this request', toDepartment: '2' }, submit, close, {
    submitting: true,
    error: 'Could not save',
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Could not save');
  expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled();
  expect(screen.getByDisplayValue('Keep this request')).toBeDisabled();
  fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  expect(close).not.toHaveBeenCalled();
  expect(submit).not.toHaveBeenCalled();
});

it('supports Ctrl+Enter through the same validated submit handler', () => {
  const submit = jest.fn();
  renderModal({ ...emptyForm, title: 'Need help', toDepartment: '2' }, submit);
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter', ctrlKey: true });
  expect(submit).toHaveBeenCalledTimes(1);
});

it('presents field errors and preserves the existing submit handler for valid data', () => {
  const onSubmit = jest.fn();
  const { rerender } = renderModal(emptyForm, onSubmit);
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  expect(screen.getByText('Title is required.')).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();

  rerender(
    <NewTicketModal
      availableDepartments={[{ id: 2, name: 'IT' }]}
      formData={{ ...emptyForm, title: 'Need help' }}
      locale="en"
      modalField="border"
      modalLabel="text-slate-700"
      modalShell="bg-white"
      nativeOptionStyle={{}}
      nativeSelectThemeStyle={{}}
      onClose={jest.fn()}
      onSubmit={onSubmit}
      setFormData={jest.fn()}
      t={key => key}
      userDepartmentId={1}
      userDepartmentName="Operations"
    />,
  );
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  expect(screen.getByText('Target department is required.')).toBeInTheDocument();
  expect(document.getElementById('new-ticket-department')).toHaveFocus();

  rerender(
    <NewTicketModal
      availableDepartments={[{ id: 2, name: 'IT' }]}
      formData={{ ...emptyForm, title: 'Need help', toDepartment: '2' }}
      locale="en"
      modalField="border"
      modalLabel="text-slate-700"
      modalShell="bg-white"
      nativeOptionStyle={{}}
      nativeSelectThemeStyle={{}}
      onClose={jest.fn()}
      onSubmit={onSubmit}
      setFormData={jest.fn()}
      t={key => key}
      userDepartmentId={1}
      userDepartmentName="Operations"
    />,
  );
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

it('localizes guidance and only offers fields that the ticket create API persists', () => {
  const setFormData = jest.fn();
  renderModal({ ...emptyForm, description: 'Unsaved draft' }, jest.fn(), jest.fn(), {
    locale: 'tr',
    t: key => translate('tr', key),
    setFormData,
  });
  expect(screen.getByRole('dialog')).toHaveAccessibleName('Yeni destek talebi');
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  expect(screen.getByText('Başlık gerekli.')).toHaveAttribute('role', 'alert');
  expect(screen.getByText(/Kritik: iş akışı durdu/)).toBeInTheDocument();
  expect(screen.queryByLabelText('Kategori')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Etiketler')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Hedef tarih')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Gelişmiş seçenekler' })).not.toBeInTheDocument();
  expect(screen.getByDisplayValue('Unsaved draft')).toBeInTheDocument();
  expect(setFormData).not.toHaveBeenCalled();
});
