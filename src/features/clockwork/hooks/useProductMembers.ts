import React from 'react';
import { fetchProductMembers } from '../api/productMembersApi';
import type { RequestFailure } from '../types';
import type { ClockworkUserFilterOption } from '../utils/presentation';
import { useScopedState } from './useScopedState';

type MembersState = { items: ClockworkUserFilterOption[]; failure: RequestFailure | null };
const NO_MEMBERS: MembersState = { items: [], failure: null };

export function useProductMembers(scope: string, productId: number | null) {
  const [{ items, failure }, setMembers] = useScopedState(scope, NO_MEMBERS);
  const [attempt, setAttempt] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    setMembers(NO_MEMBERS);
    if (!productId) return;
    fetchProductMembers(productId)
      .then(members => {
        if (active) setMembers({ items: members, failure: null });
      })
      .catch(error => {
        console.error('Error fetching product users:', error);
        if (active) setMembers({ items: [], failure: { status: (error as RequestFailure).status } });
      });
    return () => {
      active = false;
    };
  }, [attempt, productId, setMembers]);

  const retry = () => setAttempt(value => value + 1);
  return { members: items, failure, retry };
}
