import { usePetStore } from '../context/pet-store';
import { mapRemoteNeed, mapRemotePetToPet, mapRemoteTimelinePost } from '../api/mappers';
import { http } from '../api/http';
import type { Pet, PetSpecies, TimelinePost } from '../types/domain';

/** Empty for tutors: the API links the pet to the signed-in account. */
export interface PetOwner {
  organizationId?: string;
  temporaryHomeId?: string;
}

interface PetDetails {
  name: string;
  species: PetSpecies;
  speciesName?: string;
  wild?: boolean;
  sex?: Pet['sex'];
  age?: string;
  size?: Pet['size'];
  city: string;
  state: string;
  summary: string;
  story: string;
  avatarFile?: File | null;
}

interface DashboardNeedPayload {
  petId: string;
  title: string;
  description: string;
  estimatedAmount: number;
}

export type DashboardTimelineType = 'UPDATE' | 'milestone' | 'vaccine' | 'treatment_completed';

interface DashboardTimelinePayload {
  petId: string;
  title: string;
  content: string;
  type: DashboardTimelineType;
  donationUrl?: string;
}

type ApiEnvelope<T> = {
  result?: T;
};

type ApiPet = Parameters<typeof mapRemotePetToPet>[0];

const resolvePet = (petId: string) =>
  usePetStore
    .getState()
    .pets.find((pet) => pet.id === petId || pet.remoteId === petId) ?? null;

const ownerFields = (payload: PetOwner): Record<string, number> => {
  if (payload.organizationId) {
    return { organization_id: Number(payload.organizationId) };
  }
  return payload.temporaryHomeId ? { temporary_home_id: Number(payload.temporaryHomeId) } : {};
};

const petFields = (payload: PetDetails) => ({
  name: payload.name,
  species: payload.species,
  species_name: payload.speciesName || null,
  wild: payload.wild ?? false,
  gender: payload.sex ?? 'female',
  age: payload.age?.trim() || 'Idade não informada',
  size: payload.size ?? 'medium',
  story: payload.story,
  rescue_story: payload.summary,
  city: payload.city,
  state: payload.state,
});

const toFormData = (
  fields: Record<string, string | number | boolean | null>,
  avatarFile: File,
) => {
  const formData = new FormData();

  for (const [key, value] of Object.entries(fields)) {
    formData.append(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value ?? ''));
  }
  formData.append('avatar_file', avatarFile);

  return formData;
};

const storePet = (remotePet: ApiPet | undefined) => {
  if (!remotePet) {
    throw new Error('A API nao retornou o pet.');
  }

  const pet = mapRemotePetToPet(remotePet);
  usePetStore.getState().mergeRemotePets([pet]);
  return pet;
};

export const dashboardService = {
  async createPet(payload: PetDetails & PetOwner) {
    const fields = { ...ownerFields(payload), ...petFields(payload) };
    const response = await http.post<ApiEnvelope<ApiPet>>(
      '/pets',
      payload.avatarFile ? toFormData(fields, payload.avatarFile) : fields,
    );

    return storePet(response.data?.result);
  },

  async updatePet(pet: Pet, payload: PetDetails) {
    const url = `/pets/${pet.slug}`;
    const fields = petFields(payload);
    // PHP only reads uploaded files in POST requests.
    const response = payload.avatarFile
      ? await http.post<ApiEnvelope<ApiPet>>(
          url,
          toFormData({ ...fields, _method: 'PUT' }, payload.avatarFile),
        )
      : await http.put<ApiEnvelope<ApiPet>>(url, fields);

    return storePet(response.data?.result);
  },

  async removePet(pet: Pet) {
    await http.delete(`/pets/${pet.slug}`);
    usePetStore.getState().removePet(pet.id);
  },

  async addNeed(payload: DashboardNeedPayload) {
    const pet = resolvePet(payload.petId);

    if (!pet) {
      throw new Error('Pet nao encontrado para criar necessidade.');
    }

    const response = await http.post<ApiEnvelope<Parameters<typeof mapRemoteNeed>[0]>>(
      `/pets/${pet.slug}/needs`,
      {
        title: payload.title,
        description: payload.description,
        type: 'care',
        goal_amount: payload.estimatedAmount,
        urgency_level: 'HIGH',
        proof_required: true,
      },
    );

    const remoteNeed = response.data?.result;
    if (!remoteNeed) {
      throw new Error('A API nao retornou a necessidade criada.');
    }

    const mappedNeed = {
      ...mapRemoteNeed(remoteNeed),
      petId: payload.petId,
    };

    usePetStore.getState().mergeRemoteNeeds([mappedNeed]);
    return mappedNeed;
  },

  async removeTimelinePost(post: TimelinePost) {
    await http.delete(`/timeline/${post.id}`);
  },

  async addTimelinePost(payload: DashboardTimelinePayload) {
    const pet = resolvePet(payload.petId);

    if (!pet) {
      throw new Error('Pet nao encontrado para publicar a timeline.');
    }

    const response = await http.post<ApiEnvelope<Parameters<typeof mapRemoteTimelinePost>[0]>>(
      `/pets/${pet.slug}/timeline`,
      {
        title: payload.title,
        content: payload.content,
        type: payload.type,
        donation_url: payload.donationUrl || undefined,
      },
    );

    const remoteTimelinePost = response.data?.result;
    if (!remoteTimelinePost) {
      throw new Error('A API nao retornou a atualizacao publicada.');
    }

    const mappedTimelinePost = {
      ...mapRemoteTimelinePost(remoteTimelinePost),
      petId: payload.petId,
    };

    usePetStore.getState().mergeRemoteTimelinePosts([mappedTimelinePost]);
    return mappedTimelinePost;
  },
};
