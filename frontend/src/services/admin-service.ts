import type { Page } from '../api/collection';
import { http } from '../api/http';

export type ResponsibleType = 'organization' | 'temporary_home';
export type ReviewStatus = 'OPEN' | 'REVIEWING' | 'RESOLVED' | 'DISMISSED';

export interface Responsible {
  id: number;
  type: ResponsibleType;
  name: string | null;
  description: string | null;
  city: string;
  state: string;
  cnpj: string | null;
  phone: string | null;
  contact_email: string | null;
  website: string | null;
  owner_name: string | null;
  verified: boolean;
  trust_score: number;
}

export interface AdminReport {
  id: number;
  target_type: string;
  target_id: number;
  target_name: string | null;
  target_slug: string | null;
  target_hidden: boolean;
  /** Only in reports about a comment; the text is kept after it is deleted. */
  comment?: {
    text: string;
    exists: boolean;
    pet_slug: string | null;
    update_id: number | null;
  };
  /** Copy made when a conversation was reported. */
  conversation?: {
    author: string;
    reported: boolean;
    content: string;
    created_at: string;
  }[];
  /** Who wrote what was reported; can be stopped from commenting and talking. */
  author?: { id: number; restricted: boolean };
  reporter_name: string | null;
  reason: string;
  description: string;
  status: ReviewStatus;
  resolution_note: string | null;
  created_at: string;
}

export type AdminUserRole =
  'USER' | 'ONG' | 'TEMPORARY_HOME' | 'VETERINARIAN' | 'ADMIN';

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  email_verified: boolean;
  role: AdminUserRole;
  city: string | null;
  state: string | null;
  restricted: boolean;
  pets_count: number;
  created_at: string;
}

type Total = { total: number; recent: number };

export interface AdminOverview {
  pending: {
    open_reports: number;
    reviewing_reports: number;
    organizations: number;
    temporary_homes: number;
  };
  /** `recent`: created in the last 7 days. */
  totals: { users: Total; pets: Total; help_requests: Total };
  open_help_requests: number;
}

const paths: Record<ResponsibleType, string> = {
  organization: '/admin/organizations',
  temporary_home: '/admin/temporary-homes',
};

export const adminService = {
  async overview() {
    const response = await http.get<{ result: AdminOverview }>('/admin/overview');
    return response.data.result;
  },

  async users(
    filters: { search: string; role: string; restricted: boolean },
    page: number,
  ) {
    const response = await http.get<{ result: Page<AdminUser> }>('/admin/users', {
      params: {
        search: filters.search || undefined,
        role: filters.role || undefined,
        restricted: filters.restricted ? 1 : undefined,
        page,
      },
    });
    return response.data.result;
  },

  async responsibles(type: ResponsibleType, verified: boolean, page: number) {
    const response = await http.get<{ result: Page<Responsible> }>(paths[type], {
      params: { verified: verified ? 1 : 0, page },
    });
    return response.data.result;
  },

  async setVerified(target: Responsible, verified: boolean) {
    await http.patch(`${paths[target.type]}/${target.id}/verification`, { verified });
  },

  async reports(status: ReviewStatus, page: number) {
    const response = await http.get<{ result: Page<AdminReport> }>('/admin/reports', {
      params: { status, page },
    });
    return response.data.result;
  },

  async setPetHidden(petId: number, hidden: boolean) {
    await http.patch(`/admin/pets/${petId}/visibility`, { hidden });
  },

  async setRestricted(userId: number, restricted: boolean) {
    await http.patch(`/admin/users/${userId}/restriction`, { restricted });
  },

  async reviewReport(id: number, status: Exclude<ReviewStatus, 'OPEN'>, note: string) {
    await http.patch(`/admin/reports/${id}`, { status, resolution_note: note.trim() || null });
  },
};
