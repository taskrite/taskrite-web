import { Link } from 'react-router-dom';
import { translate } from '@/i18n';
import type { OnboardingStep } from '../utils/onboardingSteps';

type ChecklistProps = { locale: 'tr' | 'en'; steps: OnboardingStep[] };

export function OnboardingProgressBar({ locale, steps }: ChecklistProps) {
  const completedCount = steps.filter(step => step.done).length;
  return (
    <div className="tr-onboarding-progress" aria-label={translate(locale, 'ui.firstWorkGuide.setupProgress')}>
      <div className="tr-onboarding-progress-copy">
        <span>{translate(locale, 'ui.firstWorkGuide.progress')}</span>
        <strong>
          {completedCount} / {steps.length}
        </strong>
      </div>
      <div
        className="tr-onboarding-progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={completedCount}
        aria-label={translate(locale, 'ui.firstWorkGuide.completedSteps')}
      >
        <span style={{ width: `${Math.round((completedCount / steps.length) * 100)}%` }} />
      </div>
    </div>
  );
}

export function OnboardingChecklist({ locale, steps }: ChecklistProps) {
  const currentStepId = steps.find(step => !step.done)?.id;
  return (
    <ol className="tr-onboarding-steps">
      {steps.map(step => (
        <li key={step.id} aria-current={currentStepId === step.id ? 'step' : undefined} data-complete={step.done}>
          <span
            className="tr-onboarding-step-marker"
            aria-label={translate(locale, `ui.firstWorkGuide.${step.done ? 'completed' : 'pending'}`)}
          >
            {step.done ? '✓' : '○'}
          </span>
          <Link to={step.href}>{step.label}</Link>
          {step.id === 'product' && (
            <span className="tr-onboarding-step-note">{translate(locale, 'ui.firstWorkGuide.ready')}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
