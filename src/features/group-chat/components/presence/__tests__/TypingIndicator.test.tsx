import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';

import { getTypingSummary, TypingIndicator } from '../TypingIndicator';

describe('TypingIndicator', () => {
  it('does not render without remote participants', () => {
    const { container } = render(<TypingIndicator participants={[]} isDark={false} locale="en" />);

    expect(container).toBeEmptyDOMElement();
  });

  it('renders one typing participant', () => {
    render(
      <TypingIndicator participants={[{ username: 'deniz', displayName: 'Deniz Kaya' }]} isDark={false} locale="en" />,
    );

    expect(screen.getByText('Deniz Kaya')).toBeInTheDocument();
    expect(screen.getByText(/typing/i)).toBeInTheDocument();
  });

  it('summarizes multiple typing participants compactly', () => {
    expect(
      getTypingSummary([
        { username: 'deniz', displayName: 'Deniz Kaya' },
        { username: 'ayse', displayName: 'Ayse Demir' },
        { username: 'mehmet', displayName: 'Mehmet Kaya' },
      ]),
    ).toBe('Deniz Kaya, Ayse Demir +1');
  });

  it('includes reduced motion CSS support', () => {
    // The animation and its reduced-motion override live in TypingIndicator.css (no injected <style>).
    const css = fs.readFileSync(path.join(__dirname, '..', 'TypingIndicator.css'), 'utf8');
    expect(css).toContain('prefers-reduced-motion');
    expect(css).toMatch(/\.taskrite-typing-dot\s*\{[^}]*animation:\s*none/);
  });
});
