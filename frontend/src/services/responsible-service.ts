import { usePetStore } from '../features/pets/pet-store';
import { mapRemoteOrganization } from './api-mappers';
import { authService } from './auth-service';
import { http } from './http';

export interface OrganizationPayload {
  name: string;
  description: string;
  cnpj: string;
  phone: string;
  city: string;
  state: string;
}

export interface TemporaryHomePayload {
  description: string;
  capacity: number;
  city: string;
  state: string;
}

export const responsibleService = {
  async createOrganization(payload: OrganizationPayload) {
    const response = await http.post<{ result: Parameters<typeof mapRemoteOrganization>[0] }>(
      '/organizations',
      { ...payload, cnpj: payload.cnpj || null, phone: payload.phone || null },
    );
    usePetStore.getState().mergeRemoteOrganizations([mapRemoteOrganization(response.data.result)]);
    await authService.restoreSession();
  },

  async createTemporaryHome(payload: TemporaryHomePayload) {
    await http.post('/temporary-homes', payload);
    await authService.restoreSession();
  },
};
