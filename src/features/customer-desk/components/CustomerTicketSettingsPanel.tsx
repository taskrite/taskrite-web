import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { useCustomerTicketPluginAccess } from '@/features/entitlements/hooks/useCustomerTicketPluginAccess';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { fetchCustomerTicketSettings, updateCustomerTicketSettings } from '../api/customerTicketing';
import { TICKET_PREFIX_PATTERN, type CustomerTicketSettings } from '../types';
import { deskText } from '../utils/deskModel';
import { FieldError, FieldLabel, inputClass } from './DeskPrimitives';

const SAMPLE_CODE = '7KQ2-M9XD';

/** Product settings section for the customer ticket plugin. Renders nothing when the plugin is not available. */
export function CustomerTicketSettingsPanel({
  productId,
  theme,
  wrap,
}: {
  productId: number;
  theme: 'light' | 'dark';
  wrap: (children: React.ReactNode, title: string) => React.ReactNode;
}) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const { hasAccess, loading: accessLoading } = useCustomerTicketPluginAccess();
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => deskText(locale, key, params);
  const scope = useAsyncScope(String(productId));
  const [settings, setSettings] = React.useState<CustomerTicketSettings | null>(null);
  const [prefix, setPrefix] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!hasAccess) return;
    const controller = new AbortController();
    const owns = scope.capture();
    setSettings(null);
    fetchCustomerTicketSettings(productId, controller.signal)
      .then(data => {
        if (owns()) {
          setSettings(data);
          setPrefix(data.ticketPrefix);
          setError(null);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [hasAccess, productId, scope]);

  if (accessLoading || !hasAccess || !settings) return null;

  const normalized = prefix.trim().toUpperCase();
  const valid = TICKET_PREFIX_PATTERN.test(normalized);
  const dirty = normalized !== settings.ticketPrefix;

  const save = async () => {
    if (!valid) {
      setError(t('prefixInvalid'));
      return;
    }
    const owns = scope.capture();
    setSaving(true);
    try {
      const updated = await updateCustomerTicketSettings(productId, normalized);
      if (!owns()) return;
      setSettings(updated);
      setPrefix(updated.ticketPrefix);
      addNotification(t('prefixSaved'), 'success');
    } catch (failure) {
      if (owns()) addNotification(getApiErrorMessage(failure, { locale, operation: 'settings.manage' }), 'error');
    } finally {
      if (owns()) setSaving(false);
    }
  };

  return (
    <>
      {wrap(
        <div className="space-y-3">
          <p className={clsx('text-[13px] leading-5', workspace.textSecondary)}>{t('settingsHint')}</p>
          {settings.isConfigurable ? (
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={event => {
                event.preventDefault();
                void save();
              }}
              noValidate
            >
              <div className="w-full sm:max-w-[220px]">
                <FieldLabel theme={theme} htmlFor="customer-ticket-prefix" hint={t('prefixHint')}>
                  {t('prefixLabel')}
                </FieldLabel>
                <input
                  id="customer-ticket-prefix"
                  value={prefix}
                  maxLength={10}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={event => {
                    setPrefix(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    setError(null);
                  }}
                  aria-invalid={Boolean(error) || undefined}
                  aria-describedby="customer-ticket-prefix-preview"
                  className={clsx(inputClass(theme, Boolean(error)), 'font-mono uppercase tracking-wide')}
                />
              </div>
              <EnterpriseButton
                theme={theme}
                type="submit"
                variant="primary"
                size="compact"
                busy={saving}
                disabled={!dirty || !normalized}
              >
                {t('save')}
              </EnterpriseButton>
            </form>
          ) : (
            <p className={clsx('rounded-lg border px-3 py-2 text-[13px]', workspace.border, workspace.textSecondary)}>
              {t('prefixUnavailable')}
            </p>
          )}
          <FieldError message={error} />
          <p id="customer-ticket-prefix-preview" className={clsx('text-[13px]', workspace.textPrimary)}>
            {t('prefixPreview', { value: '' })}
            <code
              className={clsx('ml-1 rounded-md border px-1.5 py-0.5 font-mono text-xs', workspace.badge)}
            >{`${valid ? normalized : settings.ticketPrefix}-${SAMPLE_CODE}`}</code>
          </p>
          <p className={clsx('text-xs', workspace.textMuted)}>{t('prefixNote')}</p>
        </div>,
        t('settingsTitle'),
      )}
    </>
  );
}
