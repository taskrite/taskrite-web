import { useProfileText } from '../hooks/useProfileText';
import { ChangePasswordPanel, SessionsPanel } from './AccountSecurityPanels';
import { InfoList, Section, smallButton, type ThemeMode } from './ProfileSection';

export function SecurityTab({
  theme,
  accountRole,
  onLogout,
  onPasswordChanged,
  locale,
}: {
  theme: ThemeMode;
  accountRole: string;
  onLogout: () => void;
  onPasswordChanged: () => void;
  locale: 'tr' | 'en';
}) {
  const label = useProfileText();
  return (
    <div className="profile-columns">
      <Section
        theme={theme}
        title={label('accountSecurity')}
        action={
          <button type="button" onClick={onLogout} className={smallButton(theme)}>
            {label('signOut')}
          </button>
        }
      >
        <InfoList theme={theme} items={[[label('accountType'), accountRole]]} />
      </Section>
      <ChangePasswordPanel theme={theme} locale={locale} onChanged={onPasswordChanged} />
      <SessionsPanel theme={theme} locale={locale} />
      <Section theme={theme} title={label('accountRecovery')}>
        <p className="text-sm">{label('ifForgetPasswordUse')}</p>
      </Section>
    </div>
  );
}
