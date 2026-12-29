import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  EnterpriseCard,
  EnterpriseCardHeader,
  EnterpriseMetaPill,
  EnterprisePageFrame,
  EnterpriseStatusBadge,
} from './EnterpriseShell';

type Theme = 'light' | 'dark';

function PageExample({ theme }: { theme: Theme }) {
  return (
    <EnterprisePageFrame
      theme={theme}
      title="Assigned to me"
      description="Everything waiting on you in this project."
      metrics={[
        { label: 'Tasks', value: 12 },
        { label: 'Tickets', value: 3, tone: 'warning' },
        { label: 'Invitations', value: 1, tone: 'info' },
      ]}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <EnterpriseCard theme={theme}>
          <EnterpriseCardHeader
            theme={theme}
            title="Tasks"
            subtitle="Sorted by due date"
            action={
              <EnterpriseMetaPill theme={theme} accent>
                12
              </EnterpriseMetaPill>
            }
          />
          <ul className="space-y-2 p-4 text-sm">
            <li>Prepare sprint review</li>
            <li>Fix login redirect</li>
          </ul>
        </EnterpriseCard>
        <EnterpriseCard theme={theme}>
          <EnterpriseCardHeader theme={theme} title="Status badges" />
          <div className="flex flex-wrap gap-2 p-4">
            {(['neutral', 'info', 'success', 'warning', 'danger'] as const).map(tone => (
              <EnterpriseStatusBadge key={tone} theme={theme} tone={tone} dot>
                {tone}
              </EnterpriseStatusBadge>
            ))}
          </div>
        </EnterpriseCard>
      </div>
    </EnterprisePageFrame>
  );
}

const meta: Meta<typeof PageExample> = {
  title: 'Components/EnterpriseShell',
  component: PageExample,
  args: { theme: 'light' },
};
export default meta;
export const PageFrame: StoryObj<typeof PageExample> = {};
