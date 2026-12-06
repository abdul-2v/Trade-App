export type CustomerProfileEditor = 'details' | 'address' | 'notifications';
export type CustomerProfile = {
  first_name: string;
  last_name: string;
  phone: string;
  default_address: string;
  notifications_enabled: boolean;
};
type StoredProfile = {
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  default_address?: string | null;
  notifications_enabled?: boolean | null;
};
export const CUSTOMER_PROFILE_FIELDS = 'id, first_name, last_name, phone, default_address, notifications_enabled';

export function customerProfileValues(row: StoredProfile = {}): CustomerProfile {
  return {
    first_name: row.first_name ?? '',
    last_name: row.last_name ?? '',
    phone: row.phone ?? '',
    default_address: row.default_address ?? '',
    notifications_enabled: row.notifications_enabled !== false,
  };
}

export function customerProfileChanges(editor: CustomerProfileEditor, saved: CustomerProfile, draft: CustomerProfile): StoredProfile {
  if (editor === 'notifications') {
    return saved.notifications_enabled === draft.notifications_enabled ? {} : {
      notifications_enabled: draft.notifications_enabled,
    };
  }
  if (editor === 'address') {
    const address = draft.default_address.trim();
    return saved.default_address.trim() === address ? {} : { default_address: address || null };
  }
  const changes: StoredProfile = {};
  for (const field of ['first_name', 'last_name', 'phone'] as const) {
    const value = draft[field].trim();
    if (saved[field].trim() !== value) changes[field] = value;
  }
  return changes;
}
