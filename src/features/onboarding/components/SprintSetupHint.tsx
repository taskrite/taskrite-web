import { Link } from 'react-router-dom';
import { translate } from '@/i18n';
import type { SprintSetup } from '../api/onboardingApi';

const MANAGER_HINT = {
  tr: {
    planned: 'Planlanmış sprinti aktifleştir veya backlog göreviyle başla.',
    none: 'Sprint oluşturup aktifleştir veya backlog göreviyle başla.',
  },
  en: {
    planned: 'Activate a planned sprint, or start with a backlog task.',
    none: 'Create and activate a sprint, or start with a backlog task.',
  },
};

/** Tasks on the board need an active sprint; explains how this user can get one. */
export function SprintSetupHint({ locale, sprintSetup }: { locale: 'tr' | 'en'; sprintSetup: SprintSetup }) {
  return (
    <div className="tr-onboarding-prerequisite">
      <p>{translate(locale, 'ui.firstWorkGuide.quickCreateUsesActive')}</p>
      <p>
        {sprintSetup.canManage
          ? MANAGER_HINT[locale][sprintSetup.planned ? 'planned' : 'none']
          : translate(locale, 'ui.firstWorkGuide.askColleagueSprintManagement')}
      </p>
      <Link to="/crm/task-backlog">{translate(locale, 'ui.firstWorkGuide.openBacklogSprintPlanning')}</Link>
    </div>
  );
}
