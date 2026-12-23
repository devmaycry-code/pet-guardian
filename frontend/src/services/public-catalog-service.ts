import type { Need, Organization, Pet, PetLetter, TransparencyRecord } from '../types/domain';
import {
  mapRemoteNeed,
  mapRemoteOrganization,
  mapRemotePetLetter,
  mapRemotePetToPet,
  mapRemoteTransparencyRecord,
} from '../api/mappers';
import { publicHttp } from '../api/http';
import { collectionItems, type ApiCollection } from '../api/collection';
import { useRuntimeStore } from '../context/runtime-store';
import { usePetStore } from '../context/pet-store';

type ApiEnvelope<T> = {
  result?: T;
};

type ApiPet = Parameters<typeof mapRemotePetToPet>[0];
type ApiOrganization = Parameters<typeof mapRemoteOrganization>[0];
type ApiTransparencyRecord = Parameters<typeof mapRemoteTransparencyRecord>[0];

const readCollection = <T,>(payload: ApiEnvelope<ApiCollection<T>> | undefined): T[] =>
  collectionItems(payload?.result);

export interface PublicCatalog {
  pets: Pet[];
  organizations: Organization[];
  needs: Need[];
  petLetters: PetLetter[];
  transparencyRecords: TransparencyRecord[];
}

export const publicCatalogService = {
  async sync(): Promise<PublicCatalog> {
    // The home page shows the newest letters and highlights whoever needs help first.
    const [petsResponse, urgentResponse, organizationsResponse, transparencyResponse] = await Promise.all([
      publicHttp.get<ApiEnvelope<ApiCollection<ApiPet>>>('/pets'),
      publicHttp.get<ApiEnvelope<ApiCollection<ApiPet>>>('/pets', { params: { sort: 'urgency' } }),
      publicHttp.get<ApiEnvelope<ApiCollection<ApiOrganization>>>('/organizations'),
      useRuntimeStore.getState().paymentsEnabled
        ? publicHttp.get<ApiEnvelope<ApiCollection<ApiTransparencyRecord>>>('/transparency')
        : null,
    ]);

    const petsPayload = [
      ...new Map(
        [...readCollection(petsResponse.data), ...readCollection(urgentResponse.data)].map(
          (pet) => [pet.id, pet],
        ),
      ).values(),
    ];
    const pets = petsPayload.map((pet) => mapRemotePetToPet(pet));
    const organizations = readCollection(organizationsResponse.data).map((organization) =>
      mapRemoteOrganization(organization),
    );
    const needs = petsPayload.flatMap((pet) =>
      (pet.needs ?? []).map((need) => ({
        ...mapRemoteNeed(need),
        petId: String(pet.id),
      })),
    );
    const petLetters = petsPayload.flatMap((pet) =>
      (pet.letters ?? []).map((letter) => ({
        ...mapRemotePetLetter(letter),
        petId: String(pet.id),
      })),
    );
    const transparencyRecords = readCollection(transparencyResponse?.data).map((record) =>
      mapRemoteTransparencyRecord(record, new Map()),
    );

    // Starts over: pets removed since the last visit must not remain in the browser.
    usePetStore.getState().clearCatalog();
    usePetStore.getState().mergeRemotePets(pets);
    usePetStore.getState().mergeRemoteOrganizations(organizations);
    usePetStore.getState().mergeRemoteNeeds(needs);
    usePetStore.getState().mergeRemotePetLetters(petLetters);
    usePetStore.getState().mergeRemoteTransparencyRecords(transparencyRecords);

    return {
      pets,
      organizations,
      needs,
      petLetters,
      transparencyRecords,
    };
  },
};
