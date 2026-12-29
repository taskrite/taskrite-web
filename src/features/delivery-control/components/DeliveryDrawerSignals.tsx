import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { DeliveryItem } from '../api/deliveryControlApi';
import { deliveryDueDate, deliveryPresentation, deliverySignalKeys } from '../utils/riskModel';

export type DeliveryDrawerContext = {
  productId: number;
  item: DeliveryItem;
  validationRevision?: number;
  followUps?: boolean;
};

export function DeliveryDrawerSignals({ item, theme }: { item?: DeliveryItem; theme: 'light' | 'dark' }) {
  const { t, locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <section className={`rounded-lg border p-4 ${workspace.surface}`}>
      <h2 className="text-sm font-semibold">{t('deliveryWave.health')}</h2>
      {item ? (
        <>
          <ul className="mt-2 space-y-1">
            {deliveryPresentation(item).labels.map(signal => {
              const keys = deliverySignalKeys(signal);
              return (
                <li className={`text-xs ${workspace.textSecondary}`} key={signal}>
                  {t(keys.label)} · {t(keys.reason)}
                </li>
              );
            })}
          </ul>
          {item.dueDate && <p className="mt-2 text-xs font-semibold">{deliveryDueDate(item.dueDate, locale)}</p>}
        </>
      ) : (
        <p className={`mt-2 text-xs ${workspace.textSecondary}`}>{t('deliveryWorkspace.riskUnavailable')}</p>
      )}
    </section>
  );
}
