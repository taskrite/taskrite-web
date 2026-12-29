import { translate } from '@/i18n';

// Product roles are stored by their English catalog names (ProductRoles.Name). They are shown in the interface
// language; the stored value (used for authorization and API calls) never changes. Unknown roles stay as stored.
const ROLE_KEYS: Record<string, string> = {
  cto: 'cto',
  'product owner': 'productOwner',
  'project manager': 'projectManager',
  'business analyst': 'businessAnalyst',
  'software developer': 'softwareDeveloper',
  'frontend developer': 'frontendDeveloper',
  'backend developer': 'backendDeveloper',
  'fullstack developer': 'fullstackDeveloper',
  'qa engineer': 'qaEngineer',
  'ui/ux designer': 'uiUxDesigner',
  'devops engineer': 'devopsEngineer',
  'scrum master': 'scrumMaster',
  'mobile developer': 'mobileDeveloper',
  'data scientist': 'dataScientist',
  other: 'other',
};

export function productRoleLabel(role: string | null | undefined, locale: string): string {
  const raw = (role ?? '').trim();
  const key = ROLE_KEYS[raw.toLowerCase()];
  return key ? translate(locale, `ui.productRoles.${key}`) : raw;
}
