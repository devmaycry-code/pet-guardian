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
  reporter_name: string | null;
  reason: string;
  description: string;
  status: ReviewStatus;
  resolution_note: string | null;
  created_at: string;
}

export interface Page<T> {
  data: T[];
  meta: { current_page: number; last_page: number; total: number };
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

  async reviewReport(id: number, status: Exclude<ReviewStatus, 'OPEN'>, note: string) {
    await http.patch(`/admin/reports/${id}`, { status, resolution_note: note.trim() || null });
  },
};
