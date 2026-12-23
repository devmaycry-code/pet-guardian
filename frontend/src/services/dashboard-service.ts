import { usePetStore } from '../context/pet-store';
import { mapRemoteNeed, mapRemotePetToPet, mapRemoteTimelinePost } from '../api/mappers';
import { slugify } from '../utils/format';
import { http } from '../api/http';
import type { Pet, PetSpecies } from '../types/domain';

type PetOwner =
  | { organizationId: string; temporaryHomeId?: undefined }
  | { temporaryHomeId: string; organizationId?: undefined };

type DashboardPetPayload = PetOwner & {
  name: string;
  species: PetSpecies;
  speciesName?: string;
  wild?: boolean;
  sex?: Pet['sex'];
  age?: string;
  size?: 'small' | 'medium' | 'large';
  city: string;
  state: string;
  summary: string;
  story: string;
  avatarFile?: File | null;
};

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
}

type ApiEnvelope<T> = {
  result?: T;
};

const resolvePetSlug = (petId: string) =>
  usePetStore.getState().pets.find((pet) => pet.id === petId || pet.remoteId === petId)?.slug ??
  slugify(petId);

const resolvePet = (petId: string) =>
  usePetStore
    .getState()
    .pets.find((pet) => pet.id === petId || pet.remoteId === petId) ?? null;

const buildPetDraft = (payload: DashboardPetPayload) => ({
  slug: slugify(payload.name),
  sex: payload.sex ?? 'female',
  estimatedAge: payload.age?.trim() || 'Idade não informada',
  size: payload.size ?? 'medium',
});

const buildPetRequestBody = (
  payload: DashboardPetPayload,
  draft: ReturnType<typeof buildPetDraft>,
) => {
  const [ownerField, ownerId] = payload.organizationId
    ? (['organization_id', payload.organizationId] as const)
    : (['temporary_home_id', payload.temporaryHomeId ?? ''] as const);

  if (!payload.avatarFile) {
    return {
      [ownerField]: Number(ownerId),
      name: payload.name,
      slug: draft.slug,
      species: payload.species,
      species_name: payload.speciesName || null,
      wild: payload.wild ?? false,
      gender: draft.sex,
      age: draft.estimatedAge,
      size: draft.size,
      story: payload.story,
      rescue_story: payload.summary,
      city: payload.city,
      state: payload.state,
    };
  }

  const formData = new FormData();

  formData.append(ownerField, ownerId);
  formData.append('name', payload.name);
  formData.append('slug', draft.slug);
  formData.append('species', payload.species);
  formData.append('species_name', payload.speciesName ?? '');
  formData.append('wild', payload.wild ? '1' : '0');
  formData.append('gender', draft.sex);
  formData.append('age', draft.estimatedAge);
  formData.append('size', draft.size);
  formData.append('story', payload.story);
  formData.append('rescue_story', payload.summary);
  formData.append('city', payload.city);
  formData.append('state', payload.state);
  formData.append('avatar_file', payload.avatarFile);

  return formData;
};

export const dashboardService = {
  async createPet(payload: DashboardPetPayload) {
    const draft = buildPetDraft(payload);
    const response = await http.post<ApiEnvelope<Parameters<typeof mapRemotePetToPet>[0]>>(
      '/pets',
      buildPetRequestBody(payload, draft),
    );

    const remotePet = response.data?.result;
    if (!remotePet) {
      throw new Error('A API nao retornou o pet criado.');
    }

    const mappedPet = mapRemotePetToPet(remotePet);
    usePetStore.getState().mergeRemotePets([mappedPet]);
    return mappedPet;
  },

  async addNeed(payload: DashboardNeedPayload) {
    const pet = resolvePet(payload.petId);

    if (!pet) {
      throw new Error('Pet nao encontrado para criar necessidade.');
    }

    const response = await http.post<ApiEnvelope<Parameters<typeof mapRemoteNeed>[0]>>(
      `/pets/${resolvePetSlug(pet.id)}/needs`,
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

  async addTimelinePost(payload: DashboardTimelinePayload) {
    const pet = resolvePet(payload.petId);

    if (!pet) {
      throw new Error('Pet nao encontrado para publicar a timeline.');
    }

    const response = await http.post<ApiEnvelope<Parameters<typeof mapRemoteTimelinePost>[0]>>(
      `/pets/${resolvePetSlug(pet.id)}/timeline`,
      {
        title: payload.title,
        content: payload.content,
        type: payload.type,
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
