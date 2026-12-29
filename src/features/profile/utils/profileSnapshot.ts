import { field, int, intOrNull, list, text } from '@/lib/api/payload';
import { resolveProfileImageUrl } from '@/lib/images/profileImageUrl';

export type ProfileSnapshot = {
  name: string;
  surName: string;
  email: string;
  phone: string;
  location: string;
  description: string;
  avatarUrl: string | null;
  role: string;
  joinDate: string;
  department: string;
  totalTasks: number | null;
  completedTasks: number | null;
  hoursLogged: number | null;
  resolvedTickets: number | null;
  products: Array<{ id: number; name: string; managerName: string }>;
};

/** The fields a person may change; the others come from the account records. */
export type ProfileDraft = Pick<ProfileSnapshot, 'name' | 'surName' | 'description'>;

export const EMPTY_PROFILE: ProfileSnapshot = {
  name: '',
  surName: '',
  email: '',
  phone: '',
  location: '',
  description: '',
  avatarUrl: null,
  role: '',
  joinDate: '',
  department: '',
  totalTasks: null,
  completedTasks: null,
  hoursLogged: null,
  resolvedTickets: null,
  products: [],
};

export const EMPTY_DRAFT: ProfileDraft = { name: '', surName: '', description: '' };

export const draftOf = ({ name, surName, description }: ProfileSnapshot): ProfileDraft => ({
  name,
  surName,
  description,
});

export const isDraftChanged = (draft: ProfileDraft, profile: ProfileSnapshot) =>
  draft.name !== profile.name || draft.surName !== profile.surName || draft.description !== profile.description;

/** The profile and the avatar upload endpoints name the picture differently. */
export function readAvatarUrl(data: unknown): string | null {
  const url = field(data, 'avatarUrl', 'AvatarUrl', 'photoUrl', 'PhotoUrl');
  return resolveProfileImageUrl(url as string | undefined) ?? null;
}

/** Older API versions answer in PascalCase. */
export function mapProfile(data: unknown): ProfileSnapshot {
  return {
    name: text(data, ['name', 'Name']),
    surName: text(data, ['surName', 'SurName']),
    email: text(data, ['mail', 'Mail', 'email', 'Email']),
    phone: text(data, ['phone', 'Phone']),
    location: text(data, ['location', 'Location']),
    description: text(data, ['description', 'Description']),
    avatarUrl: readAvatarUrl(data),
    role: text(data, ['role', 'Role']),
    joinDate: text(data, ['insert_Date', 'Insert_Date']),
    department: text(data, ['department', 'Department']),
    totalTasks: intOrNull(data, 'totalTasks', 'TotalTasks'),
    completedTasks: intOrNull(data, 'completedTasks', 'CompletedTasks'),
    hoursLogged: intOrNull(data, 'hoursLogged', 'HoursLogged'),
    resolvedTickets: intOrNull(data, 'resolvedTickets', 'ResolvedTickets'),
    products: list(data, 'products', 'Products')
      .map(product => ({
        id: int(product, 'id', 'Id'),
        name: text(product, ['name', 'Name']),
        managerName: text(product, ['managerName', 'ManagerName']),
      }))
      .filter(product => product.id || product.name),
  };
}

export type TaskProgress = { openTasks: number | null; completionRate: number | null };

/** Unknown when either count is missing or they contradict each other. */
export function taskProgress({ totalTasks, completedTasks }: ProfileSnapshot): TaskProgress {
  if (totalTasks === null || completedTasks === null || completedTasks > totalTasks) {
    return { openTasks: null, completionRate: null };
  }
  return {
    openTasks: totalTasks - completedTasks,
    completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : null,
  };
}
