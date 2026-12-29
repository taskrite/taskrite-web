import { taskDetailShortcutFor } from '../taskDetailShortcuts';

const press = (key: string, extra: Partial<Parameters<typeof taskDetailShortcutFor>[0]> = {}) =>
  taskDetailShortcutFor({
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    defaultPrevented: false,
    isComposing: false,
    target: document.body,
    ...extra,
  });

describe('task detail shortcuts', () => {
  test('maps the single keys to actions, case-insensitively', () => {
    expect(press('l')).toEqual({ kind: 'copyLink' });
    expect(press('B')).toEqual({ kind: 'copyBranch' });
    expect(press('p')).toEqual({ kind: 'toggleProperties' });
    expect(press('1')).toEqual({ kind: 'section', index: 0 });
    expect(press('5')).toEqual({ kind: 'section', index: 4 });
    expect(press('0')).toBeNull();
    expect(press('x')).toBeNull();
  });

  test('ignores keys pressed with modifiers so browser shortcuts keep working', () => {
    expect(press('l', { ctrlKey: true })).toBeNull();
    expect(press('b', { metaKey: true })).toBeNull();
    expect(press('p', { altKey: true })).toBeNull();
  });

  test('ignores typing in fields and editors', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editor = document.createElement('div');
    editor.setAttribute('contenteditable', 'true');
    const inside = document.createElement('span');
    editor.appendChild(inside);
    document.body.append(input, textarea, editor);
    expect(press('l', { target: input })).toBeNull();
    expect(press('b', { target: textarea })).toBeNull();
    expect(press('p', { target: inside })).toBeNull();
  });

  test('ignores an event another handler already took, and IME composition', () => {
    expect(press('l', { defaultPrevented: true })).toBeNull();
    expect(press('l', { isComposing: true })).toBeNull();
  });
});
