import { formatCalendarDay } from '@/lib/format/businessTime';
import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import type { DashboardData } from '../types';
export default function DashboardMetricContext({
  data,
  department,
  loadedAt,
}: {
  data: DashboardData | null;
  department: string;
  loadedAt: Date | null;
}) {
  const { t, locale } = useI18n();
  const { currentProduct, currentAccountName } = useProduct();
  const [open, setOpen] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();
  const label = locale === 'tr' ? 'Dashboard bilgisi' : 'Dashboard information';
  React.useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const dates = (data?.weeklyProgressData ?? [])
    .map(d => d.date?.slice(0, 10))
    .filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const format = (value: string) =>
    formatCalendarDay(value, locale === 'tr' ? 'tr-TR' : 'en-US', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(value => !value)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-200/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:text-slate-400 dark:hover:bg-slate-800"
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v6m0-10v1" />
        </svg>
      </button>
      {open && (
        <aside
          id={id}
          role="dialog"
          aria-label={label}
          className="absolute left-1/2 top-10 z-50 max-h-[60vh] w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          <p>
            {[currentAccountName, currentProduct].filter(Boolean).join(' · ')} · {locale === 'tr' ? 'Düzen' : 'Layout'}:{' '}
            {department}
            {loadedAt && (
              <>
                {' '}
                · {t('dashboardScope.loaded')}{' '}
                <time dateTime={loadedAt.toISOString()}>
                  {loadedAt.toLocaleTimeString(locale === 'tr' ? 'tr-TR' : 'en-US')}
                </time>
              </>
            )}
          </p>
          <div className="mt-3">
            <p className="font-semibold">{t('dashboardScope.title')}</p>
            <p className="mt-2">
              {locale === 'tr'
                ? 'Kapsam: güncel ürün erişimi, görev izni ve departman üyelikleri. Kategori ve pozisyon erişim izni vermez.'
                : 'Scope: current product access, task permission and department memberships. Category and position do not grant access.'}
            </p>
            {dates.length > 0 && (
              <p className="mt-1">
                {locale === 'tr' ? 'Dönem' : 'Period'}: {format(dates[0])} – {format(dates[dates.length - 1])}
              </p>
            )}
            <p>{data?.dataTimeZone}</p>
            <ul className="mt-2 space-y-2">
              {(locale === 'tr'
                ? [
                    'Kişisel özet ve Görevlerim: oluşturulma tarihinden bağımsız, bana atanan güncel açık işler. Kişisel tamamlanmalar seçilen dönemde tamamlanan ve halen bana atanmış görevlerdir.',
                    'Proje dağılımı, ekip ve destek metrikleri: seçilen dönemde oluşturulan yetkili kayıtların güncel durumu. Sprintler gerçek aktif sprint atamalarını gösterir.',
                    'İş aktivitesi: seçilen dönemdeki oluşturma ve tamamlama olayları; daha önce açılmış görevlerin tamamlanmasını da içerir.',
                    'Destek: yalnız üyesi olduğunuz departmanların gelen kutuları. Liste en fazla 8 öncelikli talebi gösterir.',
                    'SLA: yalnız yapılandırılmış çözüm politikası bulunan çözülen talepler. Gözlem yoksa yüzde gösterilmez.',
                    'Saatler: seçilen dönemdeki kendi zaman kayıtlarınız. Ekip iş yükü yalnız yetkili yöneticilere gösterilir.',
                  ]
                : [
                    'Personal summary and My tasks: current assigned open work regardless of creation date. Personal completions are tasks completed in the selected period and still assigned to me.',
                    'Project distribution, team and support metrics: current status of authorized records created in the selected period. Sprints use actual active sprint assignments.',
                    'Work activity: creation and completion events in the period, including completion of older tasks.',
                    'Support: only inbound queues of your departments. The list shows up to 8 prioritized requests.',
                    'SLA: resolved requests with a configured resolution policy. No percentage without observations.',
                    'Hours: your time entries in the period. Team workload is restricted to authorized managers.',
                  ]
              ).map(text => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </div>
        </aside>
      )}
    </div>
  );
}
