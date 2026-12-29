import React from 'react';
import { Description, DialogTitle } from '@headlessui/react';
import { EnterpriseModal } from '../components/layout/EnterpriseShell';
import { EnterpriseButton } from '../components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '../design-system/workspaceStyles';
import { getSessionScopeVersion } from '../lib/auth/sessionScope';

export type DialogOptions = {
  title?: string;
  description: string;
  objectName?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'normal';
};
export type InputDialogOptions = DialogOptions & {
  label: string;
  defaultValue?: string;
  required?: boolean;
  maxLength?: number;
};
type Result = boolean | string | null;
type Request = DialogOptions & {
  id: number;
  kind: 'confirm' | 'info' | 'error' | 'input';
  input?: InputDialogOptions;
  signal: AbortSignal;
  scope: unknown;
  done: boolean;
  resolve: (value: Result) => void;
  detach: () => void;
};
type Ask = (
  kind: Request['kind'],
  options: DialogOptions,
  signal: AbortSignal,
  input?: InputDialogOptions,
) => Promise<Result>;
const Context = React.createContext<Ask | null>(null);
const plain = (value: unknown) => (typeof value === 'string' ? value : String(value ?? ''));

export function dialogCopy(locale: string) {
  return locale.startsWith('tr')
    ? {
        title: 'İşlemi onayla',
        confirm: 'Onayla',
        cancel: 'Vazgeç',
        close: 'Kapat',
        info: 'Bilgi',
        error: 'İşlem tamamlanamadı',
        discard: 'Kaydedilmemiş değişiklikler',
        leave: 'Değişiklikleri bırak',
        disconnectTitle: 'GitLab bağlantısını kaldır',
        disconnectDescription:
          'Bu işlem mevcut GitLab entegrasyonunu kaldıracaktır. Task branch ve merge akışları etkilenebilir.',
        disconnect: 'Bağlantıyı kaldır',
      }
    : {
        title: 'Confirm action',
        confirm: 'Confirm',
        cancel: 'Cancel',
        close: 'Close',
        info: 'Information',
        error: 'Action could not be completed',
        discard: 'Unsaved changes',
        leave: 'Discard changes',
        disconnectTitle: 'Remove GitLab connection',
        disconnectDescription:
          'This removes the existing GitLab integration. Task branch and merge workflows may be affected.',
        disconnect: 'Remove connection',
      };
}

export function AppDialogProvider({
  children,
  scopeKey,
  locale = 'en',
  theme = 'light',
}: {
  children: React.ReactNode;
  scopeKey?: unknown;
  locale?: string;
  theme?: 'light' | 'dark';
}) {
  const queue = React.useRef<Request[]>([]),
    sequence = React.useRef(0);
  const scope = React.useRef(scopeKey);
  scope.current = scopeKey;
  const mounted = React.useRef(true);
  const restoreTarget = React.useRef<HTMLElement | null>(null);
  const [active, setActive] = React.useState<Request | null>(null);
  const settle = React.useCallback((request: Request, result: Result, publish = true) => {
    if (request.done) return;
    request.done = true;
    request.detach();
    queue.current = queue.current.filter(item => item !== request);
    request.resolve(request.signal.aborted || !Object.is(request.scope, scope.current) ? null : result);
    if (publish && mounted.current) setActive(queue.current[0] ?? null);
  }, []);
  React.useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queue.current.slice().forEach(item => settle(item, null, false));
    };
  }, [scopeKey, settle]);
  const ask = React.useCallback<Ask>(
    (kind, options, signal, input) => {
      if (signal.aborted || !mounted.current) return Promise.resolve(null);
      return new Promise<Result>(resolve => {
        if (!queue.current.length)
          restoreTarget.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const request: Request = {
          ...options,
          id: ++sequence.current,
          kind,
          input,
          signal,
          scope: scope.current,
          done: false,
          resolve,
          detach: () => undefined,
        };
        const abort = () => settle(request, null);
        request.detach = () => signal.removeEventListener('abort', abort);
        signal.addEventListener('abort', abort, { once: true });
        queue.current.push(request);
        setActive(queue.current[0]);
      });
    },
    [settle],
  );
  // A scope cleanup also removes stale UI, without resolving any action as confirmed.
  React.useLayoutEffect(() => {
    setActive(queue.current[0] ?? null);
  }, [scopeKey]);
  React.useLayoutEffect(() => {
    if (!active && restoreTarget.current) {
      const target = restoreTarget.current;
      restoreTarget.current = null;
      if (target.isConnected) target.focus();
    }
  }, [active]);
  return (
    <Context.Provider value={ask}>
      {children}
      {active && !active.done && (
        <DialogView
          key={active.id}
          request={active}
          theme={theme}
          locale={locale}
          finish={value => settle(active, value)}
        />
      )}
    </Context.Provider>
  );
}

function DialogView({
  request,
  theme,
  locale,
  finish,
}: {
  request: Request;
  theme: 'light' | 'dark';
  locale: string;
  finish: (result: Result) => void;
}) {
  const copy = dialogCopy(locale),
    styles = getWorkspaceStyles(theme);
  const [value, setValue] = React.useState(request.input?.defaultValue ?? '');
  const labelId = React.useId();
  const informational = request.kind === 'info' || request.kind === 'error';
  const title =
    request.title || (request.kind === 'info' ? copy.info : request.kind === 'error' ? copy.error : copy.title);
  return (
    <EnterpriseModal
      open
      theme={theme}
      onClose={() => finish(null)}
      ariaLabel={plain(title)}
      className="max-w-md"
      overlayClassName="!z-[12000]"
    >
      <form
        data-taskrite-app-dialog
        className="space-y-4 p-5 sm:p-6"
        onSubmit={event => {
          event.preventDefault();
          if (request.kind === 'input' && request.input?.required && !value.trim()) return;
          finish(request.kind === 'input' ? value : true);
        }}
      >
        <DialogTitle className={`break-words text-lg font-semibold ${styles.textPrimary}`}>{plain(title)}</DialogTitle>
        <Description className={`whitespace-pre-wrap break-words text-sm leading-6 ${styles.textBodyMuted}`}>
          {plain(request.description)}
        </Description>
        {request.objectName && (
          <p
            className={`break-words rounded-lg border p-3 text-sm font-semibold ${styles.border} ${styles.textPrimary}`}
          >
            {plain(request.objectName)}
          </p>
        )}
        {request.kind === 'input' && (
          <div>
            <label htmlFor={labelId} className={styles.textPrimary}>
              {plain(request.input?.label)}
            </label>
            <input
              id={labelId}
              value={value}
              onChange={event => setValue(event.target.value)}
              required={request.input?.required}
              maxLength={request.input?.maxLength}
              className={`mt-2 w-full rounded-lg border p-2 ${styles.border} ${styles.textPrimary} bg-transparent`}
            />
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <EnterpriseButton
            theme={theme}
            type="button"
            autoFocus
            data-autofocus
            onClick={() => finish(informational ? true : null)}
          >
            {plain(informational ? copy.close : request.cancelText || copy.cancel)}
          </EnterpriseButton>
          {!informational && (
            <EnterpriseButton
              theme={theme}
              type="submit"
              variant={request.variant === 'danger' ? 'destructive' : 'primary'}
            >
              {plain(request.confirmText || copy.confirm)}
            </EnterpriseButton>
          )}
        </div>
      </form>
    </EnterpriseModal>
  );
}

/** Each owner has a cancellable lifetime, entity scope and single pending intent. */
export function useAppDialog(entityScope?: unknown) {
  const ask = React.useContext(Context);
  const controller = React.useRef(new AbortController());
  const pending = React.useRef(false),
    currentScope = React.useRef(entityScope);
  currentScope.current = entityScope;
  const actionLock = React.useRef<symbol | null>(null);
  const observedScope = React.useRef<{ value: unknown } | null>(null);
  const readScope = React.useCallback(
    () => (typeof currentScope.current === 'function' ? currentScope.current() : currentScope.current),
    [],
  );
  React.useLayoutEffect(() => {
    const value = readScope();
    if (!observedScope.current || !Object.is(observedScope.current.value, value)) {
      controller.current.abort();
      controller.current = new AbortController();
      observedScope.current = { value };
    }
  });
  React.useLayoutEffect(() => {
    if (controller.current.signal.aborted) controller.current = new AbortController();
    return () => controller.current.abort();
  }, []);
  return React.useMemo(() => {
    const request = async (kind: Request['kind'], options: DialogOptions, input?: InputDialogOptions) => {
      if (!ask || pending.current) return null; // Missing provider fails closed, never falls back to native APIs.
      const signal = controller.current.signal,
        scope = readScope();
      const session = getSessionScopeVersion();
      pending.current = true;
      try {
        const result = await ask(kind, options, signal, input);
        return !signal.aborted && session === getSessionScopeVersion() && Object.is(scope, readScope()) ? result : null;
      } finally {
        pending.current = false;
      }
    };
    return {
      confirm: async (options: DialogOptions) => (await request('confirm', options)) === true,
      inform: async (options: DialogOptions) => (await request('info', options)) === true,
      error: async (options: DialogOptions) => (await request('error', options)) === true,
      input: async (options: InputDialogOptions) => {
        const value = await request('input', options, options);
        return typeof value === 'string' ? value : null;
      },
      guard: async <T,>(action: () => Promise<T>, cancelled: T): Promise<T> => {
        if (actionLock.current) return cancelled;
        const identity = Symbol('dialog-action');
        actionLock.current = identity;
        try {
          return await action();
        } finally {
          if (actionLock.current === identity) actionLock.current = null;
        }
      },
    };
  }, [ask, readScope]);
}
