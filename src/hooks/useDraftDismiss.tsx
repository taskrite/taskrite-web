import { translate } from '../i18n';
import React from 'react';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { useI18n } from '../context/LanguageContext';

/** Local draft dismissal only; successful save and scope teardown remain owned by the form. */
export function useDraftDismiss({
  open,
  value,
  busy,
  onClose,
  theme,
  scope,
}: {
  open: boolean;
  value: unknown;
  busy: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  scope: string;
}) {
  const { locale } = useI18n();
  const baseline = React.useRef(JSON.stringify(value));
  const latestValue = React.useRef(value);
  latestValue.current = value;
  const [discard, setDiscard] = React.useState(false);
  React.useEffect(() => {
    baseline.current = JSON.stringify(latestValue.current);
    setDiscard(false);
  }, [open, scope]); // Snapshot on entry, not on each edit.
  const requestClose = () => {
    if (busy) return;
    if (JSON.stringify(value) !== baseline.current) setDiscard(true);
    else onClose();
  };
  return {
    requestClose,
    discardDialog: (
      <ConfirmationDialog
        open={open && discard}
        theme={theme}
        title={translate(locale, 'ui.useDraftDismiss.unsavedChanges')}
        description={translate(locale, 'ui.useDraftDismiss.closeWithoutSavingChanges')}
        confirmLabel={translate(locale, 'ui.useDraftDismiss.discardChanges')}
        onCancel={() => setDiscard(false)}
        onConfirm={async () => {
          if (busy) throw new Error('Save in progress');
          onClose();
        }}
      />
    ),
  };
}
