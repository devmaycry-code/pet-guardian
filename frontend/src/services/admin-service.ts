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

const paths: Record<ResponsibleType, string> = {
  organization: '/admin/organizations',
  temporary_home: '/admin/temporary-homes',
};

export const adminService = {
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
