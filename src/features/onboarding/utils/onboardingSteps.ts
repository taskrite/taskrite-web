import { translate } from '@/i18n';
import type { OnboardingFacts } from './onboardingFacts';

export type OnboardingStep = { id: string; label: string; done: boolean; href: string };

type StepOptions = {
  locale: 'tr' | 'en';
  productId: number;
  facts: OnboardingFacts | null;
  hasActiveSprint: boolean;
  canCreateTask: boolean;
  canInvite: boolean;
};

const NO_PROGRESS: OnboardingFacts = [false, false, false, false];

/** Only steps that the user is allowed to do. The product itself exists already, so its step is always done. */
export function buildOnboardingSteps({
  locale,
  productId,
  facts,
  hasActiveSprint,
  canCreateTask,
  canInvite,
}: StepOptions): OnboardingStep[] {
  const [hasTask, hasColleague, hasAssignedTask, hasCompletedAssignedTask] = facts ?? NO_PROGRESS;
  const steps: Array<OnboardingStep & { allowed: boolean }> = [
    {
      id: 'product',
      allowed: true,
      label: translate(locale, 'ui.firstWorkGuide.understandWorkspaceProduct'),
      done: true,
      href: '/crm/products',
    },
    {
      id: 'task',
      allowed: canCreateTask,
      label: translate(locale, 'ui.firstWorkGuide.createFirstTask'),
      done: hasTask,
      // Without an active sprint a new task can only go to the backlog.
      href: `/crm/task-management?newTask=1${hasActiveSprint ? '' : '&backlog=1'}`,
    },
    {
      id: 'invite',
      allowed: canInvite,
      label: translate(locale, 'ui.firstWorkGuide.inviteColleague'),
      done: hasColleague,
      href: `/crm/products/${productId}?section=members`,
    },
    {
      id: 'assign',
      allowed: canInvite,
      label: translate(locale, 'ui.firstWorkGuide.assignTaskColleague'),
      done: hasAssignedTask,
      href: '/crm/task-management',
    },
    {
      id: 'complete',
      allowed: canCreateTask,
      label: translate(locale, 'ui.firstWorkGuide.completeFirstAssignedTask'),
      done: hasCompletedAssignedTask,
      href: '/crm/task-management',
    },
  ];
  return steps.filter(step => step.allowed);
}
