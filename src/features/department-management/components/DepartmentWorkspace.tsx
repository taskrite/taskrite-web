import { translateFor } from '@/i18n';
import React from 'react';
import { Link } from 'react-router-dom';
import UserAvatar from '@/components/ui/UserAvatar';
import BusinessOutlined from '@/components/icons/material/BusinessOutlined';
import ArrowForwardRounded from '@/components/icons/material/ArrowForwardRounded';
import './departmentWorkspace.css';
import { countLabel } from '@/lib/format/countLabel';
import type { Department, DepartmentMemberPreview } from '../types';
import { departmentCategoryLabel, isMeaningfulDepartmentCategory } from '../utils/departmentCategory';

type DepartmentCardData = Pick<
  Department,
  'id' | 'productId' | 'name' | 'description' | 'categoryName' | 'userCount' | 'memberPreview'
>;

const MAX_AVATARS = 5;

/** Receives only an authorized department response, never a product's member collection. */
export function DepartmentMemberAvatars({
  members,
  total,
  isDark,
  tr,
  authorized = true,
}: {
  members: DepartmentMemberPreview[];
  total: number;
  isDark: boolean;
  tr: boolean;
  authorized?: boolean;
}) {
  if (!authorized) return null;
  const unique = Array.from(new Map(members.filter(m => m.userId > 0).map(m => [m.userId, m])).values());
  const visible = unique.slice(0, Math.min(MAX_AVATARS, Math.max(0, total)));
  const remaining = Math.max(0, total - visible.length);
  return (
    <div className="dm-team">
      {total === 0 ? (
        <span className="dm-muted">{translateFor(tr, 'ui.departmentWorkspace.noMembersYet')}</span>
      ) : (
        <>
          {visible.length > 0 && (
            <div className="dm-avatars" aria-label={translateFor(tr, 'ui.departmentWorkspace.departmentMembers')}>
              {visible.map(member => (
                <span key={member.userId} title={member.userName} data-department-avatar>
                  <UserAvatar
                    displayName={member.userName}
                    profileImageUrl={member.avatarUrl}
                    size="sm"
                    isDark={isDark}
                  />
                </span>
              ))}
              {remaining > 0 && (
                <span className="dm-more" title={tr ? `${remaining} diğer üye` : `${remaining} more members`}>
                  +{remaining}
                </span>
              )}
            </div>
          )}
          <span className="dm-member-count">
            {countLabel(total, tr ? 'tr' : 'en', { one: 'team member', other: 'team members', tr: 'takım üyesi' })}
          </span>
        </>
      )}
    </div>
  );
}

export function DepartmentCard({
  department,
  href,
  onOpen,
  isDark,
  tr,
}: {
  department: DepartmentCardData;
  href: string;
  onOpen: () => void;
  isDark: boolean;
  tr: boolean;
}) {
  const members = department.memberPreview ?? [];
  return (
    <Link className="dm-card" to={href} onClick={onOpen}>
      <div className="dm-card-heading">
        <span className="dm-department-icon">
          <BusinessOutlined />
        </span>
        <div>
          <h2>{department.name}</h2>
          {isMeaningfulDepartmentCategory(department.categoryName) && (
            <span className="dm-muted">{departmentCategoryLabel(department.categoryName, tr)}</span>
          )}
        </div>
        <ArrowForwardRounded className="dm-card-arrow" />
      </div>
      <p className="dm-card-description">
        {department.description || translateFor(tr, 'ui.departmentWorkspace.noDescriptionHasBeen')}
      </p>
      <footer>
        <DepartmentMemberAvatars members={members} total={department.userCount ?? 0} isDark={isDark} tr={tr} />
      </footer>
    </Link>
  );
}

export function DepartmentDetailHeader({
  department,
  members,
  loading,
  unavailable = false,
  isDark,
  tr,
  canManage,
  onEdit,
  editLabel,
  onAddMembers,
  addMembersLabel,
}: {
  department: DepartmentCardData;
  members: DepartmentMemberPreview[];
  loading: boolean;
  unavailable?: boolean;
  isDark: boolean;
  tr: boolean;
  canManage: boolean;
  onEdit: () => void;
  editLabel: string;
  onAddMembers?: () => void;
  addMembersLabel?: string;
}) {
  return (
    <header className="dm-detail-header">
      <div className="dm-detail-identity">
        <span className="dm-department-icon">
          <BusinessOutlined />
        </span>
        <div>
          <div className="dm-title-line">
            <h1>{department.name}</h1>
            {department.categoryName && (
              <span className="dm-category">{departmentCategoryLabel(department.categoryName, tr)}</span>
            )}
          </div>
          <p>{department.description || translateFor(tr, 'ui.departmentWorkspace.noDescriptionYet')}</p>
          {unavailable ? (
            <span className="dm-muted" role="status">
              {translateFor(tr, 'ui.departmentWorkspace.memberInformationUnavailable')}
            </span>
          ) : loading ? (
            <span className="dm-muted" role="status">
              {translateFor(tr, 'ui.departmentWorkspace.loadingMembers')}
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <DepartmentMemberAvatars members={members} total={members.length} isDark={isDark} tr={tr} />
              {canManage && members.length === 0 && onAddMembers && addMembersLabel && (
                <button type="button" className="dm-button" onClick={onAddMembers}>
                  {addMembersLabel}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {canManage && (
        <button type="button" className="dm-button" onClick={onEdit}>
          {editLabel}
        </button>
      )}
    </header>
  );
}
