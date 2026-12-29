// Wave 4C.3A: reject direct unguarded Jest startup before application tests.
require('../../test-infrastructure/isolation/entry.cjs').jest();
// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';
// Dictionaries are lazy chunks in the app; tests render synchronously, so register both up front.
import { registerLocale } from '../i18n';
import en from '../i18n/locales/en';
import tr from '../i18n/locales/tr';
registerLocale('en', en);
registerLocale('tr', tr);
