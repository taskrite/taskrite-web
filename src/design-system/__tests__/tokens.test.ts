import fs from 'fs';
import path from 'path';

const tokens = require('../tokens.cjs');

const css = fs.readFileSync(path.join(__dirname, '..', '..', 'styles', 'index.css'), 'utf8');
const block = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  return start === -1 ? '' : css.slice(start, css.indexOf('\n}', start));
};
const declared = (selector: string) =>
  new Set(Array.from(block(selector).matchAll(/(--tr-[a-z0-9-]+)\s*:/g), match => match[1]));

describe('design tokens', () => {
  test('every Tailwind token points at a variable declared in :root', () => {
    const root = declared(':root');
    expect(tokens.referencedVariables.filter((name: string) => !root.has(name))).toEqual([]);
  });

  test('colour and status tokens have a dark-theme value', () => {
    const dark = declared('.dark');
    const themed = tokens.referencedVariables.filter((name: string) => /^--tr-(color|status)-/.test(name));
    expect(themed.filter((name: string) => !dark.has(name))).toEqual([]);
  });

  test('Tailwind theme exposes semantic class names', () => {
    expect(tokens.tailwindTheme.colors.tr.surface).toBe('var(--tr-color-surface-primary)');
    expect(tokens.tailwindTheme.colors.tr['danger-text']).toBe('var(--tr-status-danger-text)');
    expect(tokens.tailwindTheme.borderRadius['tr-card']).toBe('var(--tr-radius-card)');
  });
});
