import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { MemberPermissionsEditor } from '../../hooks/useMemberPermissions';
import type { ProductMemberPermissions } from '../../types';

type LocalizedText = { en: string; tr: string };

const PRODUCT_PERMISSIONS: ReadonlyArray<{
  key: keyof ProductMemberPermissions;
  title: LocalizedText;
  description: LocalizedText;
}> = [
  {
    key: 'canDeleteTasks',
    title: { tr: 'Task silme yetkisi', en: 'Task delete permission' },
    description: {
      tr: 'Açık olduğunda bu kullanıcı seçili üründeki taskları silebilir.',
      en: 'When enabled, this user can delete tasks in the selected product.',
    },
  },
  {
    key: 'canManageSprints',
    title: { tr: 'Sprint yönetimi', en: 'Sprint management' },
    description: {
      tr: 'Açık olduğunda bu kullanıcı sprint başlatabilir ve tamamlayabilir.',
      en: 'When enabled, this user can start and complete sprints.',
    },
  },
  {
    key: 'canEditOtherTasks',
    title: { tr: 'Başkalarının taskını düzenleme', en: "Edit other users' tasks" },
    description: {
      tr: 'Açık olduğunda bu kullanıcı seçili üründe kendisine atanmamış taskların ana alanlarını düzenleyebilir.',
      en: 'When enabled, this user can edit core fields of tasks not assigned to them in the selected product.',
    },
  },
  {
    key: 'canAccessDeliveryControl',
    title: { tr: 'Delivery Control erişimi', en: 'Delivery Control access' },
    description: {
      tr: 'Business analyst ve product owner ekiplerinin ürün geliştirmeleri ile talepleri takip ettiği ekrana erişim verir.',
      en: 'Grants access to the product delivery and request tracking screen used by business analysts and product owners.',
    },
  },
  {
    key: 'canAssignSupportTickets',
    title: { tr: 'Support ticket atama', en: 'Support ticket assignment' },
    description: {
      tr: 'Açık olduğunda bu kullanıcı support ticketlarda atanan kişiyi değiştirebilir.',
      en: 'When enabled, this user can change the assignee on support tickets.',
    },
  },
];

function PermissionToggle({
  title,
  description,
  checked,
  changed,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  /** The value differs from the saved one. */
  changed: boolean;
  onChange: (allowed: boolean) => void;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <label className={`flex items-start justify-between gap-4 rounded-md border p-4 ${workspace.surfaceSoft}`}>
      <span className="min-w-0">
        <span className={`block text-sm font-semibold ${workspace.textPrimary}`}>{title}</span>
        <span className={`mt-1 block text-xs leading-5 ${workspace.textSecondary}`}>{description}</span>
        {changed && (
          <span className="block text-xs font-semibold text-blue-700 dark:text-blue-300">
            {t('adminWave.changedField')}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={event => onChange(event.target.checked)}
        className="pm-permission-check"
      />
    </label>
  );
}

/** Product-wide rights: tasks, sprints, Delivery Control and support tickets. */
export function ProductPermissionsPanel({ permissions }: { permissions: MemberPermissionsEditor['product'] }) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const language = locale === 'tr' ? 'tr' : 'en';
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="space-y-3">
        <div>
          <h3 className={`text-base font-semibold ${workspace.textPrimary}`}>
            {locale === 'tr' ? 'Ürün Operasyonları' : 'Product Operations'}
          </h3>
          <p className={`mt-1 text-sm ${workspace.textSecondary}`}>
            {locale === 'tr'
              ? 'Task, sprint ve ürün takip ekranları için ürün bazlı yetkiler.'
              : 'Product-scoped permissions for task, sprint, and product tracking screens.'}
          </p>
        </div>
        {PRODUCT_PERMISSIONS.map(({ key, title, description }) => (
          <PermissionToggle
            key={key}
            title={title[language]}
            description={description[language]}
            checked={permissions.values[key]}
            changed={permissions.values[key] !== permissions.savedValues[key]}
            onChange={allowed => permissions.change(key, allowed)}
          />
        ))}
      </div>
      <aside className={`h-fit rounded-md border border-dashed p-4 ${workspace.surfaceSoft}`}>
        <div className={`text-[11px] font-bold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
          {locale === 'tr' ? 'Uygulama notu' : 'Enforcement note'}
        </div>
        <p className={`mt-3 text-xs leading-5 ${workspace.textSecondary}`}>
          {locale === 'tr'
            ? 'Bu izinler task silme, sprint başlatma/tamamlama, başkasına atanmış taskları düzenleme, support ticket atama ve Delivery Control erişimi için geçerlidir.'
            : 'These permissions apply to task deletion, sprint start/completion, editing tasks assigned to others, support ticket assignment, and Delivery Control access.'}
        </p>
        <p className={`mt-3 text-xs leading-5 ${workspace.textSecondary}`}>
          {locale === 'tr'
            ? 'Yorum, subtask, belge ve clockwork akışları bu izinden bağımsız kalır.'
            : 'Comments, subtasks, files, and clockwork remain independent of this permission.'}
        </p>
      </aside>
    </div>
  );
}
