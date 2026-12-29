import React from 'react';
import { Dialog, DialogPanel } from '@headlessui/react';
import CloseOutlinedIcon from '@/components/icons/material/CloseOutlined';

type Props = {
  open: boolean;
  onClose: () => void;
  label: string;
  closeLabel: string;
  children: React.ReactNode;
};

/** The ticket's side panel on screens too narrow to show it next to the conversation. */
export default function TicketInspectorDrawer({ open, onClose, label, closeLabel, children }: Props) {
  return (
    <Dialog aria-label={label} open={open} onClose={onClose} className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/45" aria-hidden="true" />
      <DialogPanel
        aria-label={label}
        className="support-detail-drawer relative h-full w-[min(320px,94vw)] pt-12 shadow-xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="absolute right-3 top-2 grid h-9 w-9 place-items-center rounded-md"
        >
          <CloseOutlinedIcon aria-hidden="true" fontSize="small" />
        </button>
        {children}
      </DialogPanel>
    </Dialog>
  );
}
