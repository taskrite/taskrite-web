import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import type { Product } from '../types';

export function ProductManagerIdentity({
  product,
  theme,
  label,
}: {
  product: Product;
  theme: 'light' | 'dark';
  label?: string;
}) {
  return (
    <span className="pm-manager-identity">
      <UserAvatar
        displayName={product.manager}
        profileImageUrl={product.managerAvatarUrl}
        size="sm"
        isDark={theme === 'dark'}
      />
      <span>
        {label && <span className="pm-manager-label">{label}</span>}
        <strong>{product.manager || '—'}</strong>
      </span>
    </span>
  );
}
