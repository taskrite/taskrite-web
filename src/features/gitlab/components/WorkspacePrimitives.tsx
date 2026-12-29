// Small presentational pieces shared by the GitLab screens.
import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { safeHttpUrl } from '@/lib/security/navigationSecurity';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { gitLabStatusText } from '../utils/workspaceHelpers';
import { workspaceText } from '../utils/workspaceText';
import type { StatusTone } from '../types';

/** Sentence-case section label (no spaced-out capitals): quieter and consistent with the rest of TaskRite. */
export function SectionEyebrow({ children }: { children: React.ReactNode }) {
  const { workspace } = useWorkspaceView();
  return <p className={`text-xs font-medium ${workspace.textMuted}`}>{children}</p>;
}

export function StatusBadge({ label, tone }: { label: string; tone: StatusTone }) {
  const { locale } = useI18n();
  return (
    <span className="gl-status-badge" data-tone={tone}>
      {gitLabStatusText(locale, label) ?? workspaceText(locale, label)}
    </span>
  );
}

function initialsOf(name?: string | null) {
  const initials = String(name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');
  return initials || '?';
}

export function AvatarPill({ name, src }: { name?: string | null; src?: string | null }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name || 'Avatar'}
        className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
      />
    );
  }
  return (
    <div className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
      {initialsOf(name)}
    </div>
  );
}

/** Link to GitLab. An unsafe address from the API leaves the link without a target. */
export function GitLabLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <a href={safeHttpUrl(href)} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  );
}

/** One labelled value of a detail grid. */
export function FactTile({ label, children }: { label: string; children: React.ReactNode }) {
  const { workspace, tileClass } = useWorkspaceView();
  return (
    <div className={`rounded-md px-4 py-4 ${tileClass}`}>
      <SectionEyebrow>{label}</SectionEyebrow>
      <div className={`mt-2 text-sm font-semibold ${workspace.textPrimary}`}>{children}</div>
    </div>
  );
}

export function EmptyWorkspaceState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  const { workspace } = useWorkspaceView();
  return (
    <div className={`gl-empty rounded-md ${workspace.surfaceSoft}`}>
      <div className={`gl-empty-symbol ${workspace.badgeAccent}`}>
        <GitMergeIcon />
      </div>
      <div>
        <h3 className={workspace.textPrimary}>{title}</h3>
        <p className={workspace.textSecondary}>{description}</p>
      </div>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

function GitMergeIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className="h-6 w-6"
    >
      <circle cx="6" cy="6" r="2" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="12" cy="18" r="2" />
      <path d="M8 6h8" />
      <path d="M7.5 7.5 10.5 16" />
      <path d="M16.5 7.5 13.5 16" />
    </svg>
  );
}
