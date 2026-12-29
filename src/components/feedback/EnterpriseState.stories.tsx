import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import EnterpriseState from './EnterpriseState';

const meta: Meta<typeof EnterpriseState> = {
  title: 'Components/EnterpriseState',
  component: EnterpriseState,
  args: {
    variant: 'empty',
    title: 'No tasks yet',
    description: 'Create the first task to start planning this sprint.',
  },
  argTypes: { variant: { control: 'inline-radio', options: ['loading', 'error', 'empty'] } },
};
export default meta;
type Story = StoryObj<typeof EnterpriseState>;

export const Empty: Story = {};
export const Loading: Story = { args: { variant: 'loading', title: 'Loading tasks', description: undefined } };
export const Error: Story = {
  args: {
    variant: 'error',
    title: 'Tasks could not be loaded',
    description: 'Check your connection and try again.',
    actions: (
      <button type="button" className="rounded-md border px-3 py-1.5 text-sm">
        Retry
      </button>
    ),
  },
};
export const Compact: Story = { args: { compact: true } };
