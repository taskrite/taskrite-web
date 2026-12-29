import fs from 'fs';
import path from 'path';
import en from '@/i18n/locales/en';
import tr from '@/i18n/locales/tr';

// Ratchet guards: existing debt is counted, new debt fails the build. When you remove some, lower the
// baseline in the same change so the improvement cannot silently regress.
const BASELINE = {
  inlineLocaleTernaries: 18,
  explicitAny: 1,
  // Theme branches (`isDark ? 'bg-slate-900' : 'bg-white'`) should become design-token classes.
  isDarkBranches: 9,
  // `tr ? 'Kapat' : 'Close'` text belongs in the locale files.
  inlineTrTernaries: 21,
};

const SRC = path.join(process.cwd(), 'src');
const sourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return ['__fixtures__', 'stories', 'i18n'].includes(entry.name) ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) &&
      !/\.(test|stories)\.(ts|tsx)$/.test(entry.name) &&
      entry.name !== 'setupTests.ts'
      ? [full]
      : [];
  });
const count = (pattern: RegExp) =>
  sourceFiles(SRC).reduce((total, file) => total + (fs.readFileSync(file, 'utf8').match(pattern)?.length ?? 0), 0);

export const INLINE_LOCALE_TERNARY = /\b(?:isTr|isTurkish)\s*\?\s*['"`]|startsWith\(\s*['"]tr['"]\s*\)\s*\?\s*['"`]/g;
export const EXPLICIT_ANY = /:\s*any\b|\bas any\b|<any>/g;
export const IS_DARK_BRANCH = /\bisDark\s*\?/g;
export const INLINE_TR_TERNARY = /\btr\s*\?\s*['"`]/g;

test('locale strings carry no decorative emoji (icon-only keys excepted)', () => {
  const allowed = /^\s*(removeButton|activeWithIcon):/;
  for (const locale of ['en', 'tr']) {
    const lines = fs.readFileSync(path.join(SRC, 'i18n', 'locales', `${locale}.ts`), 'utf8').split('\n');
    const offenders = lines.filter(
      line => !allowed.test(line) && /:\s*"[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(line),
    );
    expect(offenders).toEqual([]);
  }
});

test('no new inline Turkish/English text in components (use locale files)', () => {
  expect(count(INLINE_LOCALE_TERNARY)).toBeLessThanOrEqual(BASELINE.inlineLocaleTernaries);
});

test('no new inline `tr ? ... : ...` text (use locale files)', () => {
  expect(count(INLINE_TR_TERNARY)).toBeLessThanOrEqual(BASELINE.inlineTrTernaries);
});

test('no new isDark theme branches (use bg-tr-* / text-tr-* tokens)', () => {
  expect(count(IS_DARK_BRANCH)).toBeLessThanOrEqual(BASELINE.isDarkBranches);
});

test('no new explicit any', () => {
  expect(count(EXPLICIT_ANY)).toBeLessThanOrEqual(BASELINE.explicitAny);
});

test('English and Turkish locale files define exactly the same keys', () => {
  const flat = (value: unknown, prefix = '', out = new Set<string>()) => {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const name = prefix ? `${prefix}.${key}` : key;
      if (child && typeof child === 'object' && !Array.isArray(child)) flat(child, name, out);
      else out.add(name);
    }
    return out;
  };
  const english = flat(en),
    turkish = flat(tr);
  expect([...english].filter(key => !turkish.has(key))).toEqual([]);
  expect([...turkish].filter(key => !english.has(key))).toEqual([]);
});

test('global focus-visible safety net stays in place (WCAG 2.4.7)', () => {
  // Formatting (quotes, line breaks) is not part of the contract.
  const css = fs
    .readFileSync(path.join(SRC, 'styles', 'index.css'), 'utf8')
    .replace(/'/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\( /g, '(')
    .replace(/ \)/g, ')');
  const utilities = css.indexOf('@tailwind utilities');
  const outlineRule = css.indexOf('.outline-none:focus-visible:not([class*="focus:"])');
  const fieldRule = css.indexOf('select, textarea):focus-visible:not([aria-invalid="true"])');
  expect(outlineRule).toBeGreaterThan(utilities);
  expect(fieldRule).toBeGreaterThan(utilities);
  expect(css.slice(outlineRule, outlineRule + 300)).toContain('outline-color: var(--tr-color-accent)');
  expect(css.slice(fieldRule, fieldRule + 200)).toContain('border-color: var(--tr-color-accent)');
});

// Type scale (src/styles/index.css --tr-type-*): 11 micro, 12 label/caption, 13 secondary, 14 body, 16 section, 24 page.
// Text below 11px is unreadable on standard displays, and half-pixel sizes drift off the scale.
const OFF_SCALE_FONT_SIZE =
  /text-\[(?:[0-9]|10)(?:\.\d+)?px\]|text-\[\d+\.\d+px\]|fontSize:\s*['"]?(?:[0-9]|10)(?:px)?['"]?[,\s}]|font-size:\s*(?:(?:[0-9]|10)(?:\.\d+)?px|\d+\.\d+px)/g;
const styleFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return ['__fixtures__', 'stories'].includes(entry.name) ? [] : styleFiles(full);
    return /\.(tsx|ts|css)$/.test(entry.name) && !/\.(test|stories)\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });

test('font sizes stay on the type scale (no text below 11px, no half-pixel sizes)', () => {
  const offenders = styleFiles(SRC).flatMap(file =>
    (fs.readFileSync(file, 'utf8').match(OFF_SCALE_FONT_SIZE) ?? []).map(hit => `${path.relative(SRC, file)}: ${hit}`),
  );
  expect(offenders).toEqual([]);
});

test('cookies are only written through the shared cookie helper', () => {
  const writers = sourceFiles(SRC).filter(file => /\bdocument\.cookie\s*=[^=]/.test(fs.readFileSync(file, 'utf8')));
  expect(writers.map(file => path.relative(SRC, file).replace(/\\/g, '/'))).toEqual(['lib/browser/cookies.ts']);
});
