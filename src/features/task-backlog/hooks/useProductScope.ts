import React from 'react';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';

/**
 * Ownership checks for work that outlives a render: a result may only be applied while the product and the session
 * it was requested for are still the current ones.
 */
export function useProductScope(productId: number | null) {
  const currentProductRef = React.useRef(productId);
  currentProductRef.current = productId;

  const isCurrentProduct = React.useCallback((id: number | null | undefined) => id === currentProductRef.current, []);
  const capture = React.useCallback((id: number | null | undefined) => {
    const session = getSessionScopeVersion();
    return () => id === currentProductRef.current && session === getSessionScopeVersion();
  }, []);

  return React.useMemo(() => ({ capture, isCurrentProduct }), [capture, isCurrentProduct]);
}

export type ProductScope = ReturnType<typeof useProductScope>;
