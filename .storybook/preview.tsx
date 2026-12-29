import React from 'react';
import type { Decorator, Preview } from '@storybook/react-vite';
import '../src/styles/index.css';

// Mirrors ThemeContext: the app toggles the `dark` class on <html>, and every --tr-* token follows it.
const withTheme: Decorator = (Story, context) => {
  const theme = context.globals.theme === 'dark' ? 'dark' : 'light';
  React.useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.body.style.background = 'var(--tr-color-canvas)';
  }, [theme]);
  return (
    <div style={{ padding: 24, minHeight: '100vh', background: 'var(--tr-color-canvas)' }}>
      <Story args={{ ...context.args, theme }} />
    </div>
  );
};

const preview: Preview = {
  decorators: [withTheme],
  globalTypes: {
    theme: {
      description: 'Light / dark theme',
      toolbar: { title: 'Theme', icon: 'mirror', items: ['light', 'dark'], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: 'light' },
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'error' },
    controls: { expanded: true },
  },
};

export default preview;
