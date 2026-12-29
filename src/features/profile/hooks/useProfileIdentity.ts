import { productRoleLabel } from '@/features/product-management/utils/productRoleLabel';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useOptionalWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { getDateLocale } from '@/lib/format/localeFormatting';
import { formatDay } from '@/lib/format/businessTime';
import { accountRoleLabel, workspaceRoleLabel } from '../utils/profileRoles';
import type { ProfileSnapshot } from '../utils/profileSnapshot';
import { useProfileText } from './useProfileText';

/** Who the person is in the current workspace and product, ready to show: missing values are already worded. */
export function useProfileIdentity(profile: ProfileSnapshot) {
  const { user } = useAuth();
  const { locale } = useI18n();
  const { currentProduct, currentAccountName, currentAccountId, accounts, accountsError, accountsLoading } =
    useProduct();
  const label = useProfileText();
  const productExperience = useOptionalWorkspaceExperience();
  // The profile endpoint does not always carry the product role; the role in the selected product is already
  // known to the workspace, so it fills the gap instead of showing "not available" for a member with a role.
  const productRole = profile.role || productExperience?.productRoleName;
  const workspaceRole =
    !accountsError && !accountsLoading ? accounts?.find(account => account.id === currentAccountId)?.role : undefined;
  const unavailable = label('notAvailable');
  const notAdded = label('notAdded');

  const joinDate = () =>
    profile.joinDate
      ? formatDay(profile.joinDate, getDateLocale(locale), { day: 'numeric', month: 'numeric', year: 'numeric' })
      : notAdded;

  return {
    displayName: `${profile.name} ${profile.surName}`.trim() || user?.name || user?.username || label('notSpecified'),
    username: user?.username || label('notSpecified'),
    email: profile.email || user?.email || notAdded,
    phone: profile.phone || notAdded,
    location: profile.location || notAdded,
    department: profile.department || notAdded,
    joinDate: joinDate(),
    accountRole: accountRoleLabel(user?.role, locale) ?? unavailable,
    workspaceRole: workspaceRole ? workspaceRoleLabel(workspaceRole, locale) : unavailable,
    productRole: productRole ? productRoleLabel(productRole, locale) : unavailable,
    /** Undefined while no workspace or product is selected. */
    workspaceName: currentAccountName || undefined,
    productName: currentProduct || undefined,
  };
}

export type ProfileIdentity = ReturnType<typeof useProfileIdentity>;
