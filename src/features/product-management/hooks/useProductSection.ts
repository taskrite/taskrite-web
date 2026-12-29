import React from 'react';
import { useLocation } from 'react-router-dom';
import type { ProductSection } from '../components/ProductWorkspace';

const MANAGER_SECTIONS: readonly ProductSection[] = ['invitations', 'integrations', 'settings', 'audit'];
const SECTIONS: readonly ProductSection[] = ['overview', 'members', ...MANAGER_SECTIONS];

/**
 * Active tab of the product detail. A link can open one with `?section=`. Without the right to manage the product,
 * the tabs of its manager fall back to the overview.
 */
export function useProductSection(canManage: boolean) {
  const { pathname, search } = useLocation();
  const requested = new URLSearchParams(search).get('section');
  const linked = SECTIONS.find(section => section === requested) ?? 'overview';
  const [activeSection, setActiveSection] = React.useState<ProductSection>(linked);
  React.useEffect(() => {
    if (requested) setActiveSection(linked);
  }, [linked, pathname, requested]);
  const visibleSection = !canManage && MANAGER_SECTIONS.includes(activeSection) ? 'overview' : activeSection;
  return [visibleSection, setActiveSection] as const;
}
