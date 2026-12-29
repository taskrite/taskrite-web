import React from 'react';
import clsx from 'clsx';

import API_URLS from '@/config/apiConfig';
import { useAuthenticatedImage } from '@/components/ui/AuthenticatedImage';

type CdnImageProps = {
  fileId: number;
  fileName: string;
  onOpen: () => void;
  isDark: boolean;
  square?: boolean;
  className?: string;
};

export type CdnImageComponent = React.ComponentType<CdnImageProps>;

export const CdnImage: React.FC<CdnImageProps> = ({ fileId, fileName, onOpen, square, className }) => {
  const { resolved: src } = useAuthenticatedImage(API_URLS.cdnFileServe(fileId));

  if (!src) {
    return (
      <div
        className={clsx(
          square
            ? 'flex aspect-square w-full items-center justify-center rounded-xl'
            : 'flex h-36 w-full max-w-[340px] items-center justify-center rounded-xl',
          'bg-slate-200 dark:bg-slate-800',
        )}
      >
        <svg className="h-6 w-6 animate-spin opacity-40" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
        </svg>
      </div>
    );
  }

  if (square) {
    return (
      <div className={clsx('aspect-square w-full overflow-hidden', className)}>
        <button type="button" onClick={onOpen} className="block h-full w-full cursor-zoom-in" aria-label={fileName}>
          <img src={src} alt="" className="h-full w-full object-cover transition hover:opacity-90" />
        </button>
      </div>
    );
  }

  return (
    <button type="button" onClick={onOpen} className="block cursor-zoom-in" aria-label={fileName}>
      <img
        src={src}
        alt=""
        className={clsx(
          'h-auto max-h-[240px] w-full max-w-[340px] cursor-zoom-in rounded-xl object-cover shadow-sm transition hover:opacity-90 sm:max-h-[280px]',
          className,
        )}
      />
    </button>
  );
};
