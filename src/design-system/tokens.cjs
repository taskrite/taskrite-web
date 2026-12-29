'use strict';
// Single source for the design tokens that Tailwind exposes as classes.
// Values live in src/styles/index.css as --tr-* CSS variables (light in :root, dark in .dark),
// so a class such as `bg-tr-surface` follows the theme without `isDark ? ... : ...` branches.

const { color, statusTones, statusParts, radius, shadow } = require('./tokens.json');

const v = name => `var(--tr-${name})`;

const tailwindTheme = {
  colors: {
    tr: {
      ...Object.fromEntries(Object.entries(color).map(([key, token]) => [key, v(`color-${token}`)])),
      ...Object.fromEntries(
        statusTones.flatMap(tone => statusParts.map(part => [`${tone}-${part}`, v(`status-${tone}-${part}`)])),
      ),
    },
  },
  borderRadius: Object.fromEntries(radius.map(name => [`tr-${name}`, v(`radius-${name}`)])),
  boxShadow: Object.fromEntries(shadow.map(name => [`tr-${name}`, v(`shadow-${name}`)])),
};

/** Every CSS variable the Tailwind theme points at; a test checks they all exist in index.css. */
const referencedVariables = [
  ...Object.values(color).map(token => `--tr-color-${token}`),
  ...statusTones.flatMap(tone => statusParts.map(part => `--tr-status-${tone}-${part}`)),
  ...radius.map(name => `--tr-radius-${name}`),
  ...shadow.map(name => `--tr-shadow-${name}`),
];

module.exports = { color, statusTones, statusParts, radius, shadow, tailwindTheme, referencedVariables };
