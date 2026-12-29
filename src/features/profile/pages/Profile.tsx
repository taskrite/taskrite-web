import React from 'react';
import { useNavigate } from 'react-router-dom';
import { EnterprisePage, PageHeader, PageTabs } from '@/components/layout/EnterpriseShell';
import { useAppDialog } from '@/context/AppDialogContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { ActivityTab } from '../components/ActivityTab';
import { AvatarAction } from '../components/AvatarAction';
import { AvatarEditorModal } from '../components/AvatarEditorModal';
import { OverviewTab } from '../components/OverviewTab';
import { PreferencesTab } from '../components/PreferencesTab';
import { ProfileEditDialog } from '../components/ProfileEditDialog';
import { EditIcon } from '../components/ProfileIcons';
import { ProfileIdentityPanel } from '../components/ProfileIdentityPanel';
import { SecurityTab } from '../components/SecurityTab';
import { useProfileData } from '../hooks/useProfileData';
import { useProfileIdentity } from '../hooks/useProfileIdentity';
import { useProfileText } from '../hooks/useProfileText';
import { draftOf, EMPTY_DRAFT, isDraftChanged, type ProfileDraft } from '../utils/profileSnapshot';
import './Profile.css';

type ProfileTab = 'overview' | 'activity' | 'security' | 'preferences';

const NOTICE_MS = 3500;

function Profile() {
  const { user, logout } = useAuth();
  const { locale, setLocale } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { addNotification } = useNotification();
  const navigate = useNavigate();
  const label = useProfileText();
  const workspace = getWorkspaceStyles(theme);

  const [activeTab, setActiveTab] = React.useState<ProfileTab>('overview');
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<ProfileDraft>(EMPTY_DRAFT);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState('');
  const [isAvatarOpen, setIsAvatarOpen] = React.useState(false);
  const [isAvatarUploading, setIsAvatarUploading] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState('');
  const appDialog = useAppDialog(() => isEditOpen);

  const closeDialogs = React.useCallback(() => {
    setIsEditOpen(false);
    setIsAvatarOpen(false);
    setDraft(EMPTY_DRAFT);
  }, []);
  const data = useProfileData({ onDenied: closeDialogs });
  const { profile, isLoading, loaded, failureStatus } = data;
  const identity = useProfileIdentity(profile);
  const canEdit = loaded && !isLoading;
  const hasUnsavedChanges = isDraftChanged(draft, profile);

  const openEditDialog = () => {
    setSaveError('');
    setDraft(draftOf(profile));
    setIsEditOpen(true);
  };

  const closeEditDialog = () =>
    appDialog.guard(async () => {
      if (data.isSaving()) return;
      const mayDiscard =
        !hasUnsavedChanges ||
        (await appDialog.confirm({ description: label('haveUnsavedChangesClose'), variant: 'danger' }));
      if (!mayDiscard) return;
      setIsEditOpen(false);
      setDraft(draftOf(profile));
    }, undefined);

  const handleSave = async () => {
    if (!loaded || !hasUnsavedChanges || data.isSaving()) return;
    const name = draft.name.trim();
    const surName = draft.surName.trim();
    if (!name || !surName) {
      addNotification(label('firstLastNameRequired'), 'warning', NOTICE_MS, label('error'));
      return;
    }
    setSaveError('');
    setIsSaving(true);
    const result = await data.saveDraft({ name, surName, description: draft.description });
    setIsSaving(false);
    if (result === 'saved') {
      setIsEditOpen(false);
      addNotification(label('profileUpdatedSuccessfully'), 'success', NOTICE_MS, label('success'));
    } else if (result === 'refused') setSaveError(label('failedUpdateProfile'));
    else if (result === 'failed') setSaveError(label('errorOccurred'));
  };

  const handleAvatarUpload = async (file: File) => {
    if (!loaded || data.isSaving()) return;
    setAvatarError('');
    setIsAvatarUploading(true);
    const result = await data.uploadAvatar(file);
    setIsAvatarUploading(false);
    if (result === 'saved') {
      setIsAvatarOpen(false);
      addNotification(label('profilePhotoUpdated'), 'success', NOTICE_MS, label('success2'));
    } else if (result !== 'ignored') setAvatarError(label('failedUpdateProfilePhoto'));
  };

  const handleLogout = () =>
    void appDialog.guard(async () => {
      if (await appDialog.confirm({ description: label('signOutSession') })) await logout();
    }, undefined);

  const actionButtonClass = `inline-flex h-9 items-center justify-center gap-2 rounded-md border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${workspace.buttonSecondary}`;
  const showsProfileData = activeTab === 'overview' || activeTab === 'activity';

  return (
    <EnterprisePage theme={theme} className="profile-page min-h-screen px-4 py-4 sm:px-6 lg:px-8">
      <PageHeader
        theme={theme}
        flush
        breadcrumb={[identity.workspaceName ?? label('workspace'), label('profile')]}
        title={label('profile')}
        description={label('personalWorkspaceIdentity')}
        actions={
          <button type="button" onClick={openEditDialog} disabled={!canEdit} className={actionButtonClass}>
            <EditIcon />
            {label('editProfile2')}
          </button>
        }
      />

      <ProfileIdentityPanel
        theme={theme}
        identity={identity}
        isActive={loaded}
        avatar={
          <AvatarAction
            theme={theme}
            displayName={identity.displayName}
            username={user?.username}
            avatarUrl={profile.avatarUrl}
            label={label('changePhoto')}
            onClick={() => {
              setAvatarError('');
              setIsAvatarOpen(true);
            }}
            disabled={!canEdit}
          />
        }
        tabs={
          <PageTabs
            theme={theme}
            flush
            className="px-4"
            ariaLabel={label('profile')}
            panelId="profile-section"
            activeId={activeTab}
            onChange={id => setActiveTab(id as ProfileTab)}
            tabs={[
              { id: 'overview', label: label('overview') },
              { id: 'activity', label: label('activity') },
              { id: 'security', label: label('security') },
              { id: 'preferences', label: label('preferences') },
            ]}
          />
        }
      />

      <div
        className="mt-4"
        id="profile-section"
        role="tabpanel"
        aria-labelledby={`profile-section-${activeTab}`}
        tabIndex={0}
      >
        {showsProfileData && isLoading && (
          <p role="status" className="mb-3">
            {label('loading')}
          </p>
        )}
        {showsProfileData && failureStatus !== null && (
          <div role="alert" className="profile-alert">
            {label(data.isDenied ? 'profileAccessCouldNot' : 'couldNotLoadProfile')}
            <button type="button" onClick={data.retry} className={actionButtonClass}>
              {label('retry')}
            </button>
          </div>
        )}
        {activeTab === 'overview' && loaded && (
          <OverviewTab theme={theme} profile={profile} identity={identity} onEdit={openEditDialog} />
        )}
        {activeTab === 'activity' && loaded && <ActivityTab theme={theme} profile={profile} />}
        {activeTab === 'security' && (
          <SecurityTab
            theme={theme}
            accountRole={identity.accountRole}
            locale={locale}
            onLogout={handleLogout}
            onPasswordChanged={() => void logout()}
          />
        )}
        {activeTab === 'preferences' && (
          <PreferencesTab
            theme={theme}
            locale={locale}
            onLocale={setLocale}
            onTheme={toggleTheme}
            onOpenPreferences={() => navigate('/crm/preferences')}
          />
        )}
      </div>

      <ProfileEditDialog
        theme={theme}
        open={isEditOpen}
        draft={draft}
        profile={profile}
        isSaving={isSaving}
        saveDisabled={!hasUnsavedChanges || !canEdit}
        error={saveError}
        onDraftChange={setDraft}
        onClose={closeEditDialog}
        onSave={() => void handleSave()}
      />

      <AvatarEditorModal
        theme={theme}
        open={isAvatarOpen}
        displayName={identity.displayName}
        username={user?.username}
        avatarUrl={profile.avatarUrl}
        isSaving={isAvatarUploading}
        errorMessage={avatarError}
        onClose={() => setIsAvatarOpen(false)}
        onSave={file => void handleAvatarUpload(file)}
      />
    </EnterprisePage>
  );
}

/** Remounts for every user, workspace and product, so an open form never carries over to another scope. */
export default function ScopedProfile() {
  const { user } = useAuth();
  const { currentAccountId, currentProductId } = useProduct();
  if (!user?.userId) return null;
  return <Profile key={JSON.stringify([user.userId, currentAccountId, currentProductId])} />;
}
