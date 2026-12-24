import { http } from '../api/http';
import { usePetStore } from '../context/pet-store';
import type { HelpType, Pet } from '../types/domain';

type ApiHelpRequest = {
  type: HelpType;
  description: string;
  created_at: string;
};

export const helpService = {
  async open(pet: Pet, payload: { type: HelpType; description: string }) {
    const response = await http.post<{ result: ApiHelpRequest }>(
      `/pets/${pet.slug}/help`,
      payload,
    );
    const { type, description, created_at } = response.data.result;
    usePetStore
      .getState()
      .mergeRemotePets([
        { ...pet, help: { type, description, createdAt: created_at } },
      ]);
  },

  async close(pet: Pet) {
    await http.delete(`/pets/${pet.slug}/help`);
    usePetStore.getState().mergeRemotePets([{ ...pet, help: undefined }]);
  },

  async offer(pet: Pet, message: string) {
    const { data } = await http.post<{ result: { conversation_id: number } }>(
      `/pets/${pet.slug}/help/offers`,
      { message },
    );

    return String(data.result.conversation_id);
  },
};
