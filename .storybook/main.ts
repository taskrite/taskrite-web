import type { StorybookConfig } from '@storybook/react-vite';

// Component workshop for the TaskRite design system. It uses its own minimal Vite config
// (.storybook/vite.config.ts) so the release environment checks in vite.config.ts never run here.
const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-a11y'],
  framework: {
    name: '@storybook/react-vite',
    options: { builder: { viteConfigPath: '.storybook/vite.config.ts' } },
  },
  core: { disableTelemetry: true },
  staticDirs: [],
};

export default config;
