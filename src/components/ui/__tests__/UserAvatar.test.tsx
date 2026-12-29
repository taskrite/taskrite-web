import { render, screen } from '@testing-library/react';
import UserAvatar from '../UserAvatar';

describe('UserAvatar availability', () => {
  it.each([
    ['online', 'Online'],
    ['away', 'Away'],
    ['busy', 'Busy'],
    ['inCall', 'In Call'],
    ['offline', 'Offline'],
    ['unknown', 'Status unknown'],
  ] as const)('exposes %s as an accessible status', (presence, label) => {
    render(<UserAvatar displayName="Ada Yılmaz" presence={presence} />);
    expect(screen.getByLabelText(label)).toHaveAttribute('title', label);
  });
});
