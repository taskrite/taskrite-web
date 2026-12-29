import { useI18n } from '@/context/LanguageContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';

/** Department and the role held in it; people without a department are shown as a plain user. */
export function useMembershipLabel(): string {
  const { locale, t } = useI18n();
  const { departmentName, departmentRole } = useWorkspaceExperience();
  if (!departmentName) return locale === 'tr' ? 'Kullanıcı' : 'User';
  const role = t(departmentRole === 'manager' ? 'departments.roleManager' : 'departments.roleMember');
  return `${departmentName} · ${role}`;
}
