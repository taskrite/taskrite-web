import React from 'react';
import { useProfileText } from '../hooks/useProfileText';
import type { ProfileSnapshot } from '../utils/profileSnapshot';
import { Section, smallButton, type ThemeMode } from './ProfileSection';

const PAGE_SIZE = 12;

export function ActivityTab({ theme, profile }: { theme: ThemeMode; profile: ProfileSnapshot }) {
  const label = useProfileText();
  const [page, setPage] = React.useState(1);
  const lastPage = Math.max(1, Math.ceil(profile.products.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const start = (currentPage - 1) * PAGE_SIZE;
  return (
    <div className="profile-columns">
      <Section theme={theme} title={label('activity')}>
        <p className="text-sm">{label('accountActivityHistoryUnavailable')}</p>
      </Section>
      <Section theme={theme} title={label('productMemberships')} subtitle={label('productsCanAccess')}>
        {profile.products.length === 0 ? (
          <p className="text-sm">{label('noAccessibleProducts')}</p>
        ) : (
          <ul className="space-y-2">
            {profile.products.slice(start, start + PAGE_SIZE).map(product => (
              <li key={product.id || product.name} className="profile-wrap text-sm">
                <strong>{product.name}</strong>
                {product.managerName && <span> ? {product.managerName}</span>}
              </li>
            ))}
          </ul>
        )}
        {lastPage > 1 && (
          <div className="profile-actions mt-4">
            <button
              type="button"
              className={smallButton(theme)}
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              {label('previous')}
            </button>
            <span role="status">
              {currentPage} / {lastPage}
            </span>
            <button
              type="button"
              className={smallButton(theme)}
              disabled={currentPage === lastPage}
              onClick={() => setPage(currentPage + 1)}
            >
              {label('next')}
            </button>
          </div>
        )}
      </Section>
    </div>
  );
}
