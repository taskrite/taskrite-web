import React from 'react';
import type { ChatGroup } from '../../../types';
import { chatPanelText } from '../../../utils/chatPanelText';
import { DetailsSection } from '../DetailsSection';

const MAX_ABOUT_LENGTH = 500;

/** The group's "About" text; the creator edits it in place. */
export function DetailsAbout({
  group,
  locale,
  canEdit,
  onSave,
}: {
  group: ChatGroup;
  locale: string;
  canEdit: boolean;
  onSave?: (text: string) => Promise<boolean>;
}) {
  const saved = group.description ?? '';
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(saved);
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    setEditing(false);
    setDraft(group.description ?? '');
  }, [group.id, group.description]);

  const editable = canEdit && Boolean(onSave);
  if (group.isGroup === false || (!group.description && !editable)) return null;

  const text = (key: string) => chatPanelText(locale, key);
  const cancel = () => {
    setEditing(false);
    setDraft(saved);
  };
  const save = async () => {
    if (!onSave) return;
    setSaving(true);
    const ok = await onSave(draft.trim());
    setSaving(false);
    if (ok) setEditing(false);
  };

  if (!editing)
    return (
      <DetailsSection
        title={text('about')}
        action={
          editable ? (
            <button type="button" className="chat-section-link" onClick={() => setEditing(true)}>
              {text(group.description ? 'editAbout' : 'addAbout')}
            </button>
          ) : undefined
        }
      >
        {group.description ? (
          <p className="chat-details-about">{group.description}</p>
        ) : (
          <p className="chat-details-empty">{text('aboutEmpty')}</p>
        )}
      </DetailsSection>
    );

  return (
    <DetailsSection title={text('about')}>
      <form
        className="chat-details-about-form"
        onSubmit={event => {
          event.preventDefault();
          void save();
        }}
      >
        <textarea
          value={draft}
          maxLength={MAX_ABOUT_LENGTH}
          rows={3}
          autoFocus
          disabled={saving}
          aria-label={text('about')}
          placeholder={text('aboutPlaceholder')}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key !== 'Escape') return;
            // The page listens for Escape too; leaving the editor must not reach it.
            event.stopPropagation();
            cancel();
          }}
        />
        <div>
          <button type="button" onClick={cancel} disabled={saving}>
            {text('cancel')}
          </button>
          <button type="submit" className="is-primary" disabled={saving}>
            {text('save')}
          </button>
        </div>
      </form>
    </DetailsSection>
  );
}
