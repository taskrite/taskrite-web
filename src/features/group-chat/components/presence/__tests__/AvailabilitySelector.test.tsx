import { fireEvent, render, screen } from '@testing-library/react';
import { AvailabilitySelector } from '../AvailabilitySelector';
import { useAvailabilityPreference } from '@/features/group-chat/hooks/useAvailabilityPreference';

jest.mock('@/features/group-chat/hooks/useAvailabilityPreference', () => ({ useAvailabilityPreference: jest.fn() }));

const preferenceHook = useAvailabilityPreference as jest.Mock;

describe('AvailabilitySelector', () => {
  it('shows the selected status and changes it from the shared menu control', () => {
    const setManualAvailability = jest.fn();
    preferenceHook.mockReturnValue({
      availability: { preference: 'Away', version: 4 },
      saving: false,
      isConnected: true,
      setManualAvailability,
    });

    render(<AvailabilitySelector locale="en" />);

    expect(screen.getByRole('button', { name: 'Away' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Busy' }));
    expect(setManualAvailability).toHaveBeenCalledWith('Busy');
  });

  it('disables changes while disconnected', () => {
    preferenceHook.mockReturnValue({
      availability: null,
      saving: false,
      isConnected: false,
      setManualAvailability: jest.fn(),
    });
    render(<AvailabilitySelector locale="tr" />);
    expect(screen.getByRole('button', { name: 'Meşgul' })).toBeDisabled();
  });
});
