import React from 'react';
import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import Check from '@/components/icons/material/Check';
import ExpandMore from '@/components/icons/material/ExpandMore';
import PersonAddOutlined from '@/components/icons/material/PersonAddOutlined';
import type { ProductUserOption } from '../types';
import type { CalendarCopy } from '../utils/copy';

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join('');

export default function CalendarParticipantPicker({
  users,
  value,
  onChange,
  copy,
  theme,
  disabled,
}: {
  users: ProductUserOption[];
  value: number[];
  onChange: (ids: number[]) => void;
  copy: CalendarCopy;
  theme: 'light' | 'dark';
  disabled: boolean;
}) {
  const [query, setQuery] = React.useState('');
  const trigger = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();
  // Keep participants omitted from the current directory editable without dropping their IDs.
  const directory = React.useMemo(() => {
    const byId = new Map(users.map(user => [user.userId, user]));
    value.forEach(userId => {
      if (!byId.has(userId)) byId.set(userId, { userId, name: `${copy.existingParticipant} #${userId}` });
    });
    return Array.from(byId.values());
  }, [users, value, copy.existingParticipant]);
  const selected = Array.from(new Set(value));
  const normalize = (text: string) => text.toLocaleLowerCase(copy.localeCode);
  const matched = directory.filter(user =>
    normalize(`${user.name} ${user.email || ''}`).includes(normalize(query.trim())),
  );
  const nameFor = (userId: number) =>
    directory.find(user => user.userId === userId)?.name || `${copy.existingParticipant} #${userId}`;
  return (
    <div className="calendar-participant-picker">
      <div className="calendar-section-heading">
        <label htmlFor={id}>{copy.formParticipants}</label>
        <span className="calendar-count" role="status">
          {selected.length} {copy.participantsSelected}
        </span>
      </div>
      <Combobox
        immediate
        multiple
        value={selected}
        onChange={ids => onChange(Array.from(new Set(ids)))}
        disabled={disabled}
        onClose={() => setQuery('')}
      >
        <div className="calendar-picker-control">
          <PersonAddOutlined fontSize="small" aria-hidden="true" />
          <ComboboxInput
            id={id}
            aria-label={copy.searchParticipants}
            aria-describedby={`${id}-hint`}
            autoComplete="off"
            placeholder={copy.searchParticipantsPlaceholder}
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
          <ComboboxButton ref={trigger} aria-label={copy.invitePeople}>
            <ExpandMore fontSize="small" />
          </ComboboxButton>
        </div>
        <ComboboxOptions
          modal={false}
          anchor={{ to: 'bottom start', gap: 6, padding: 12 }}
          portal
          className={`calendar-workspace calendar-picker-options ${theme === 'dark' ? 'calendar-dark' : ''}`}
        >
          {matched.length === 0 ? (
            <div className="calendar-picker-empty">
              <strong>{copy.noParticipantsFound}</strong>
              <p>{copy.noParticipantsFoundHint}</p>
            </div>
          ) : (
            matched.map(user => (
              <ComboboxOption key={user.userId} value={user.userId} className="calendar-picker-option">
                {({ selected: checked }) => (
                  <>
                    <span className="calendar-person-initials" aria-hidden="true">
                      {initials(user.name)}
                    </span>
                    <span className="calendar-person-info">
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </span>
                    {checked && <Check fontSize="small" aria-hidden="true" />}
                  </>
                )}
              </ComboboxOption>
            ))
          )}
        </ComboboxOptions>
      </Combobox>
      <p id={`${id}-hint`} className="calendar-muted">
        {copy.participantHint}
      </p>
      {selected.length > 0 && (
        <div className="calendar-selected-people">
          {selected.slice(0, 2).map(userId => (
            <button
              type="button"
              key={userId}
              disabled={disabled}
              aria-label={`${copy.removeParticipant}: ${nameFor(userId)}`}
              onClick={() => onChange(value.filter(id => id !== userId))}
            >
              <span className="calendar-person-initials" aria-hidden="true">
                {initials(nameFor(userId))}
              </span>
              <span className="calendar-person-name">{nameFor(userId)}</span>
              <span aria-hidden="true">×</span>
            </button>
          ))}
          {selected.length > 2 && (
            <button type="button" disabled={disabled} onClick={() => trigger.current?.click()}>
              +{selected.length - 2} {copy.more}
            </button>
          )}
          <button type="button" disabled={disabled} className="calendar-link" onClick={() => onChange([])}>
            {copy.clearSelection}
          </button>
        </div>
      )}
    </div>
  );
}
