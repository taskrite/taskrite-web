/** @type {import('tailwindcss').Config} */
const { tailwindTheme } = require('./src/design-system/tokens.cjs');

// Tailwind 3.3 only knows the 0/5/10/20/25/.../95 opacity steps, so modifiers such as bg-white/86 or
// dark:bg-slate-950/35 were silently dropped. Screens use many in-between steps; allow every whole percent.
const opacity = Object.fromEntries(Array.from({ length: 101 }, (_, value) => [String(value), String(value / 100)]));

module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    // Token-backed additions only (bg-tr-surface, text-tr-text-primary, rounded-tr-card, shadow-tr-popover ...);
    // the default Tailwind palette stays available for existing screens.
    extend: { ...tailwindTheme, opacity: { ...opacity, ...(tailwindTheme.opacity || {}) } },
  },
  plugins: [],
};
