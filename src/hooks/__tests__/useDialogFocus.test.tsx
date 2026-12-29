import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { useDialogFocus } from '../useDialogFocus';

it('excludes controls disabled through a fieldset and traps focus at the dialog while saving', () => {
  const close = jest.fn();
  function Fixture() {
    const ref = React.useRef<HTMLDivElement>(null);
    useDialogFocus(true, ref, close);
    return (
      <div ref={ref} role="dialog" tabIndex={-1}>
        <fieldset disabled>
          <input aria-label="Draft" />
          <button tabIndex={0}>Save</button>
        </fieldset>
      </div>
    );
  }
  render(<Fixture />);
  expect(screen.getByRole('dialog')).toHaveFocus();
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(screen.getByRole('dialog')).toHaveFocus();
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(screen.getByRole('dialog')).toHaveFocus();
});
