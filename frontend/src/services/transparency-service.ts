import { usePetStore } from '../context/pet-store';
import type { TransparencyRecord } from '../types/domain';
import { mapRemoteTransparencyRecord } from '../api/mappers';
import { publicHttp } from '../api/http';

type ApiEnvelope<T> = {
  result?: T;
};

type ApiTransparencyRecord = Parameters<typeof mapRemoteTransparencyRecord>[0];

interface ApiTransparencySummary {
  raised_total: number;
  spent_total: number;
  verified_organizations: number;
}

export const transparencyService = {
  async summary() {
    const response = await publicHttp.get<{ result: ApiTransparencySummary }>(
      '/transparency/summary',
    );
    return response.data.result;
  },

  async list(): Promise<TransparencyRecord[]> {
    const response = await publicHttp.get<ApiEnvelope<ApiTransparencyRecord[]>>('/transparency');
    const records = (response.data?.result ?? []).map((record) =>
      mapRemoteTransparencyRecord(record, new Map()),
    );

    usePetStore.getState().mergeRemoteTransparencyRecords(records);
    return records;
  },
};
