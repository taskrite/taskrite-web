import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Preferences from '../Preferences';
import { LanguageProvider } from '@/context/LanguageContext';
import { deleteCookie, getCookie } from '@/lib/browser/cookies';
import { shouldPromptForTaskBranch } from '@/features/task-management/utils/git/gitLabConfig';

jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: jest.fn() }) }));
const show = () =>
  render(
    <React.StrictMode>
      <LanguageProvider initialLocale="tr">
        <Preferences />
      </LanguageProvider>
    </React.StrictMode>,
  );
beforeEach(() => {
  deleteCookie('createBranchFirst');
  deleteCookie('preferredLanguage');
});
afterEach(() => {
  jest.restoreAllMocks();
  deleteCookie('createBranchFirst');
  deleteCookie('preferredLanguage');
});

test('opening preferences in StrictMode writes no preference cookie and preserves the default prompt', () => {
  const setter = jest.spyOn(Document.prototype, 'cookie', 'set');
  show();
  expect(setter).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'GitLab branch hatırlatma tercihi' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(getCookie('createBranchFirst')).toBeNull();
  expect(shouldPromptForTaskBranch(true, 'inprogress', null, null)).toBe(true);
  expect(screen.getAllByText(/bu tarayıcıda 365 gün/)).toHaveLength(2);
});
test('only an explicit branch preference change writes the cookie, once per click', () => {
  const setter = jest.spyOn(Document.prototype, 'cookie', 'set');
  show();
  fireEvent.click(screen.getByRole('button', { name: 'GitLab branch hatırlatma tercihi' }));
  expect(setter).toHaveBeenCalledTimes(1);
  expect(getCookie('createBranchFirst')).toBe('false');
  expect(getCookie('preferredLanguage')).toBeNull();
  expect(shouldPromptForTaskBranch(true, 'inprogress', null, getCookie('createBranchFirst'))).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'GitLab branch hatırlatma tercihi' }));
  expect(setter).toHaveBeenCalledTimes(2);
  expect(getCookie('createBranchFirst')).toBe('true');
});
test('existing choices are read without refreshing expiry on mount', () => {
  document.cookie = 'createBranchFirst=false;path=/';
  document.cookie = 'preferredLanguage=en;path=/';
  const setter = jest.spyOn(Document.prototype, 'cookie', 'set');
  show();
  expect(setter).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'GitLab branch prompt preference' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('en');
});
test('language choice persists only on a user change and leaves the branch cookie unset', () => {
  const setter = jest.spyOn(Document.prototype, 'cookie', 'set');
  show();
  fireEvent.change(screen.getByRole('combobox', { name: 'Dil' }), { target: { value: 'en' } });
  expect(setter).toHaveBeenCalledTimes(1);
  expect(getCookie('preferredLanguage')).toBe('en');
  expect(getCookie('createBranchFirst')).toBeNull();
});
test('cookie blocking keeps the requested language and branch behavior usable in memory', () => {
  show();
  jest.spyOn(Document.prototype, 'cookie', 'set').mockImplementation(() => {
    throw new DOMException('Storage blocked', 'SecurityError');
  });
  fireEvent.click(screen.getByRole('button', { name: 'GitLab branch hatırlatma tercihi' }));
  expect(screen.getByRole('button', { name: 'GitLab branch hatırlatma tercihi' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  fireEvent.change(screen.getByRole('combobox', { name: 'Dil' }), { target: { value: 'en' } });
  expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('en');
});
