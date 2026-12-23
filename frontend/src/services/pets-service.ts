import { useRuntimeStore } from '../context/runtime-store';
import { usePetStore } from '../context/pet-store';
import type {
  HelpType,
  Need,
  NeedPriority,
  Pet,
  PetLetter,
  PetSpecies,
  PetStatus,
  TimelinePost,
  TransparencyRecord,
} from '../types/domain';
import type { Page } from '../api/collection';
import { http, publicHttp } from '../api/http';
import {
  mapRemoteNeed,
  mapRemotePetLetter,
  mapRemotePetToPet,
  mapRemoteTimelinePost,
  mapRemoteTransparencyRecord,
} from '../api/mappers';

export interface PetFilters {
  query?: string;
  species?: 'all' | PetSpecies;
  status?: 'all' | PetStatus;
  urgency?: 'all' | NeedPriority;
  help?: 'all' | '1' | HelpType;
  /** Leaves out personal pets, which never receive money. */
  supportable?: boolean;
}

type ApiEnvelope<T> = {
  result?: T;
};

type ApiPet = Parameters<typeof mapRemotePetToPet>[0];
type ApiNeed = Parameters<typeof mapRemoteNeed>[0];
type ApiTimelinePost = Parameters<typeof mapRemoteTimelinePost>[0];
type ApiTransparencyRecord = Parameters<typeof mapRemoteTransparencyRecord>[0];

export interface PetProfileData {
  pet: Pet;
  organization: {
    id: string;
    slug: string;
    name: string;
    description: string;
    city: string;
    state: string;
  } | null;
  needs: Need[];
  timeline: TimelinePost[];
  letters: PetLetter[];
  transparency: TransparencyRecord[];
}

/** Statuses that exist in the API; the site shows some of them with another name. */
const apiStatus: Partial<Record<PetStatus, string>> = {
  available: 'AVAILABLE',
  temporary_home: 'SPONSORED',
  adopted: 'ADOPTED',
  memorial: 'MEMORIAL',
};

export const petStatusOptions = Object.keys(apiStatus) as PetStatus[];

const MAX_PER_PAGE = 50;

const fetchPets = async (
  client: typeof http,
  params: Record<string, string | number | undefined>,
): Promise<Page<Pet>> => {
  const response = await client.get<{ result: Page<ApiPet> }>('/pets', {
    params,
  });
  const { data, meta } = response.data.result;
  const pets = data.map((entry) => mapRemotePetToPet(entry));

  usePetStore.getState().mergeRemotePets(pets);
  usePetStore.getState().mergeRemoteNeeds(
    data.flatMap((pet) =>
      (pet.needs ?? []).map((need) => ({
        ...mapRemoteNeed(need),
        petId: String(pet.id),
      })),
    ),
  );

  return { data: pets, meta };
};

export const petsService = {
  list(filters: PetFilters = {}, page = 1) {
    const chosen = (value?: string) => (value === 'all' ? undefined : value);

    return fetchPets(publicHttp, {
      search: filters.query || undefined,
      species: chosen(filters.species),
      status:
        filters.status && filters.status !== 'all'
          ? apiStatus[filters.status]
          : undefined,
      urgency_level: chosen(filters.urgency)?.toUpperCase(),
      help: chosen(filters.help),
      // Only rescued pets look for sponsors, although the API status is the same.
      supportable: filters.supportable || filters.status === 'available' ? 1 : undefined,
      page,
    });
  },

  /** Pets the signed-in user follows. */
  followed(page = 1) {
    return fetchPets(http, { followed: 1, page });
  },

  /** Every pet under the care of the signed-in user, for the dashboard forms. */
  async managed() {
    const pets: Pet[] = [];

    for (let page = 1, last = 1; page <= last; page += 1) {
      const { data, meta } = await fetchPets(http, {
        managed: 1,
        per_page: MAX_PER_PAGE,
        page,
      });
      pets.push(...data);
      last = meta.last_page;
    }

    return pets;
  },

  /** Returns null when there is no pet at this address. */
  async show(slug: string) {
    try {
      const response = await publicHttp.get<{ result: ApiPet }>(`/pets/${encodeURIComponent(slug)}`);
      const pet = mapRemotePetToPet(response.data.result);
      usePetStore.getState().mergeRemotePets([pet]);
      return pet;
    } catch (error) {
      if ((error as { response?: { status?: number } }).response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  async profile(slug: string): Promise<PetProfileData | null> {
    // Public routes; the token tells which posts the user liked and opens the caretaker's hidden pets.
    const { paymentsEnabled } = useRuntimeStore.getState();

    try {
      const [petResponse, needsResponse, timelineResponse, transparencyResponse] =
        await Promise.all([
          http.get<ApiEnvelope<ApiPet>>(`/pets/${slug}`),
          paymentsEnabled ? http.get<ApiEnvelope<ApiNeed[]>>(`/pets/${slug}/needs`) : null,
          http.get<ApiEnvelope<ApiTimelinePost[]>>(`/pets/${slug}/timeline`),
          paymentsEnabled
            ? http.get<ApiEnvelope<ApiTransparencyRecord[]>>(`/pets/${slug}/transparency`)
            : null,
        ]);

      const remotePet = petResponse.data?.result;

      if (remotePet) {
        const mappedPet = mapRemotePetToPet(remotePet);
        const mappedNeeds = (needsResponse?.data?.result ?? []).map((need) => ({
          ...mapRemoteNeed(need),
          petId: mappedPet.id,
        }));
        const mappedTimeline = (timelineResponse.data?.result ?? []).map((post) => ({
          ...mapRemoteTimelinePost(post),
          petId: mappedPet.id,
        }));
        const mappedLetters = (remotePet.letters ?? []).map((letter) => ({
          ...mapRemotePetLetter(letter),
          petId: mappedPet.id,
        }));
        const mappedTransparency = (transparencyResponse?.data?.result ?? []).map((record) => ({
          ...mapRemoteTransparencyRecord(record, new Map()),
          petId: mappedPet.id,
        }));

        usePetStore.getState().mergeRemotePets([mappedPet]);
        usePetStore.getState().mergeRemoteNeeds(mappedNeeds);
        usePetStore.getState().mergeRemoteTimelinePosts(mappedTimeline);
        usePetStore.getState().mergeRemoteTransparencyRecords(mappedTransparency);

        const organization = remotePet.organization
          ? {
              id: String(remotePet.organization.id),
              slug: remotePet.organization.slug,
              name: remotePet.organization.name,
              description: remotePet.organization.description ?? '',
              city: remotePet.organization.city,
              state: remotePet.organization.state,
            }
          : null;

        return {
          pet: mappedPet,
          organization,
          needs: mappedNeeds,
          timeline: mappedTimeline,
          letters: mappedLetters,
          transparency: mappedTransparency,
        };
      }
    } catch (error) {
      if ((error as { response?: { status?: number } }).response?.status !== 404) {
        throw error;
      }
    }

    // A copy kept in the browser could bring back a pet that was removed.
    const removed = usePetStore.getState().pets.find((entry) => entry.slug === slug);
    if (removed) {
      usePetStore.getState().removePet(removed.id);
    }

    return null;
  },
};
