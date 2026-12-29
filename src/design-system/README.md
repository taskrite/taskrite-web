# TaskRite design system

## Tokens

The values live in `src/styles/index.css` as `--tr-*` CSS variables. Light values are in `:root`; dark values are in `.dark`, the class that ThemeContext adds to `<html>`.

`tokens.json` lists which variables are exposed to Tailwind, and `tokens.cjs` maps them into `tailwind.config.js`:

| Class                                                  | Variable                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `bg-tr-surface`, `bg-tr-surface-muted`, `bg-tr-canvas` | `--tr-color-surface-primary`, `--tr-color-surface-secondary`, `--tr-color-canvas` |
| `text-tr-text-primary`, `text-tr-text-secondary`       | `--tr-color-text-*`                                                               |
| `border-tr-border`, `bg-tr-accent`                     | `--tr-color-border`, `--tr-color-accent`                                          |
| `text-tr-danger-text`, `bg-tr-success-background`, …   | `--tr-status-<tone>-<part>`                                                       |
| `rounded-tr-card`, `rounded-tr-control`                | `--tr-radius-*`                                                                   |
| `shadow-tr-popover`, `shadow-tr-card`                  | `--tr-shadow-*`                                                                   |

New code uses these classes instead of `isDark ? 'bg-slate-900' : 'bg-white'` branches. A token class follows the theme on its own, so the component does not need a `theme` prop for colours. `tokens.test.ts` fails if a token points to a variable that does not exist, or if it has no dark value.

To add a token:

1. Declare it in `:root` and `.dark` in `index.css`.
2. Add it to `tokens.json`.

## Storybook

```powershell
npm run storybook
```

This opens the workshop at http://127.0.0.1:6006. Use the toolbar's **Theme** switch for light or dark. The a11y panel runs axe on every story.

Stories sit next to their component (`*.stories.tsx`). Write stories only for presentational components; anything that needs API contexts should be split first.

## Visual regression

```powershell
npm run storybook:build
```

```powershell
npm run visual:test
```

Every story is screenshotted in light and dark and compared with the baselines in `visual/__screenshots__/<platform>/`.

When a change is intentional, run `npm run visual:update` and commit the new PNGs. Baselines are per platform (font rendering differs), so CI on Linux needs its own `linux/` baselines generated once on CI. To skip a story, tag it with `tags: ['no-visual']`.
