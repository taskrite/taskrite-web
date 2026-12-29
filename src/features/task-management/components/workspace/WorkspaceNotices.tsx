import EnterpriseState from '@/components/feedback/EnterpriseState';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';

type NoticeProps = {
  theme: 'light' | 'dark';
  t: (key: string) => string;
};

/** The product's tasks are loading. */
export function WorkspaceLoading({ theme, t }: NoticeProps) {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className={`text-center ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
        <div className="text-4xl mb-4">⏳</div>
        <p className="text-lg font-semibold">{t('taskManagement.loadingText')}</p>
      </div>
    </div>
  );
}

/** The product's tasks could not be loaded. */
export function WorkspaceError({ theme, t, message, onRetry }: NoticeProps & { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <EnterpriseState
        variant="error"
        title={t('taskManagement.errorText')}
        description={message}
        actions={
          <EnterpriseButton variant="primary" theme={theme} onClick={onRetry}>
            {t('taskManagement.retryBtn')}
          </EnterpriseButton>
        }
      />
    </div>
  );
}

/** No product is selected, so there is nothing to show yet. */
export function WorkspaceWithoutProduct({ theme, t, onSelectProduct }: NoticeProps & { onSelectProduct: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <EnterpriseState
        variant="empty"
        title={t('taskManagement.noProduct')}
        description={t('taskManagement.noProductHint')}
        actions={
          <EnterpriseButton variant="primary" theme={theme} onClick={onSelectProduct}>
            {t('taskManagement.selectProductAction')}
          </EnterpriseButton>
        }
      />
    </div>
  );
}
