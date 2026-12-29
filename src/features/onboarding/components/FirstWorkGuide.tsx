import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { canOfferTaskCreation } from '@/features/task-management/utils/editor/createTaskIntent';
import { translate } from '@/i18n';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { onboardingKey, readGuideState, storeGuideState } from '../utils/guideState';
import { buildOnboardingSteps } from '../utils/onboardingSteps';
import { OnboardingChecklist, OnboardingProgressBar } from './OnboardingChecklist';
import { SprintSetupHint } from './SprintSetupHint';

export { onboardingKey };

/** Checklist for the first steps in a new product. Shown only where creating the product offered it. */
export default function FirstWorkGuide() {
  const { currentProductId, currentProduct, currentAccountName, isLoading, loadError } = useProduct();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { locale } = useI18n();
  const { authorizationStatus, productRoleName, canManageMembers, isRestrictedSupportUser } = useWorkspaceExperience();
  const isAuthorized = authorizationStatus === 'authorized';
  const canCreateTask =
    canOfferTaskCreation(authorizationStatus, productRoleName, currentProductId) && !isRestrictedSupportUser;
  const canInvite = canManageMembers && isAuthorized;

  const storageKey = onboardingKey(user?.userId ?? 0, currentProductId ?? 0);
  const [activeKey, setActiveKey] = React.useState(storageKey);
  const [open, setOpen] = React.useState(() => readGuideState(storageKey) === 'open');
  React.useEffect(() => {
    setActiveKey(storageKey);
    setOpen(readGuideState(storageKey) === 'open');
  }, [storageKey]);
  const { facts, sprintSetup, failed, refresh } = useOnboardingProgress({
    storageKey,
    open,
    canCreateTask,
    canInvite,
  });

  if (!currentProductId || !user || isLoading || loadError) return null;
  // Until the state was read again after a product switch, it still describes the previous product.
  if (isRestrictedSupportUser || !isAuthorized || activeKey !== storageKey) return null;
  const savedState = readGuideState(storageKey);
  if (savedState !== 'open' && savedState !== 'dismissed') return null;

  const toggle = (nextOpen: boolean) => {
    setOpen(nextOpen);
    storeGuideState(storageKey, nextOpen);
  };

  if (!open) {
    return (
      <button type="button" onClick={() => toggle(true)} className="tr-onboarding-resume">
        {translate(locale, 'ui.firstWorkGuide.continueSetupGuide')}
      </button>
    );
  }

  const steps = buildOnboardingSteps({
    locale,
    productId: currentProductId,
    facts,
    hasActiveSprint: sprintSetup?.active ?? false,
    canCreateTask,
    canInvite,
  });
  const renderChecklist = () => {
    if (failed) {
      return (
        <p role="alert" className="tr-onboarding-message">
          {translate(locale, 'ui.firstWorkGuide.progressCouldNotLoaded')}
        </p>
      );
    }
    if (!facts) {
      return (
        <p role="status" className="tr-onboarding-message">
          {translate(locale, 'ui.firstWorkGuide.loadingProgress')}
        </p>
      );
    }
    return <OnboardingChecklist locale={locale} steps={steps} />;
  };

  return (
    <section
      aria-label={translate(locale, 'ui.firstWorkGuide.gettingStartedGuide')}
      className={`tr-onboarding-card ${theme === 'dark' ? 'tr-onboarding-card-dark' : 'tr-onboarding-card-light'}`}
    >
      <header className="tr-onboarding-header">
        <div className="min-w-0">
          <p className="tr-onboarding-eyebrow">{translate(locale, 'ui.firstWorkGuide.gettingStarted')}</p>
          <h2>{translate(locale, 'ui.firstWorkGuide.getTeamWorkingTogether')}</h2>
          <p className="tr-onboarding-description">{translate(locale, 'ui.firstWorkGuide.taskriteBringsTasksTeam')}</p>
        </div>
        <button type="button" onClick={() => toggle(false)} className="tr-onboarding-dismiss">
          {translate(locale, 'ui.firstWorkGuide.doLater')}
        </button>
      </header>

      <div className="tr-onboarding-context" aria-label={translate(locale, 'ui.firstWorkGuide.currentScope')}>
        <span>
          <small>{translate(locale, 'ui.firstWorkGuide.workspace')}</small>
          <strong title={currentAccountName || undefined}>
            {currentAccountName || translate(locale, 'ui.firstWorkGuide.selectedWorkspace')}
          </strong>
        </span>
        <span>
          <small>{translate(locale, 'ui.firstWorkGuide.product')}</small>
          <strong title={currentProduct || undefined}>{currentProduct || `#${currentProductId}`}</strong>
        </span>
      </div>
      <p className="tr-onboarding-value">{translate(locale, 'ui.firstWorkGuide.productReadyCreateTask')}</p>

      {sprintSetup && !sprintSetup.active && canCreateTask && (
        <SprintSetupHint locale={locale} sprintSetup={sprintSetup} />
      )}
      {facts && <OnboardingProgressBar locale={locale} steps={steps} />}
      {renderChecklist()}
      {(canCreateTask || canInvite) && (
        <button type="button" onClick={refresh} className="tr-onboarding-refresh">
          {translate(locale, 'ui.firstWorkGuide.refreshProgress')}
        </button>
      )}
    </section>
  );
}
