import { useMemo } from 'react';
import { isWorkModuleVisible, WORK_NAVIGATION } from '@/components/layout/workNavigation';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { canOfferTaskCreation } from '@/features/task-management/utils/editor/createTaskIntent';
import { translate } from '@/i18n';
import { buildCommands, type NavigationTarget } from '../utils/commands';

/**
 * The screens and actions offered to the user.
 * @param ready the user's access to the current product is confirmed; before that nothing is offered
 */
export function usePaletteCommands(ready: boolean) {
  const { currentProductId } = useProduct();
  const { locale } = useI18n();
  const { isRestrictedSupportUser, authorizationStatus, productRoleName, canAccessDeliveryControl } =
    useWorkspaceExperience();
  const tr = locale.startsWith('tr');
  const canCreateTask =
    canOfferTaskCreation(authorizationStatus, productRoleName, currentProductId) && !isRestrictedSupportUser;

  const workItems = useMemo(
    () =>
      WORK_NAVIGATION.filter(item =>
        isWorkModuleVisible(item.path, {
          productOnlyMode: !ready,
          isRestrictedSupportUser,
          canAccessDeliveryControl,
          canAccessCustomerTicketPlugin: false,
          canAccessCustomerPages: false,
        }),
      ),
    [ready, isRestrictedSupportUser, canAccessDeliveryControl],
  );
  const navigationTargets = useMemo<NavigationTarget[]>(
    () =>
      ready
        ? [
            { label: 'dashboard', path: '/', icon: 'dashboard' },
            { label: 'groupChat', path: '/crm/chat', icon: 'groupChat' },
            ...workItems.map(({ label, path, icon }) => ({ label, path, icon })),
          ]
        : [],
    [ready, workItems],
  );
  const commands = useMemo(
    () =>
      buildCommands({
        tr,
        productId: currentProductId,
        canCreateTask,
        canCreateTicket: ready,
        workItems: navigationTargets,
        labelFor: label => translate(locale, `sidebar.${label}`),
      }),
    [tr, currentProductId, canCreateTask, ready, navigationTargets, locale],
  );

  return { canCreateTask, workItems, navigationTargets, commands };
}
