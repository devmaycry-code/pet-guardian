import { usePetStore } from '../context/pet-store';
import type {
  ReportReason,
  TextReportReason,
  TextReportTarget,
} from '../types/domain';
import { mapRemoteReport } from '../api/mappers';
import { http } from '../api/http';

type ApiEnvelope<T> = {
  result?: T;
};

type ApiReport = Parameters<typeof mapRemoteReport>[0];

export const reportsService = {
  async create(payload: {
    petId?: string;
    reason: ReportReason;
    description: string;
  }) {
    if (!payload.petId) {
      throw new Error('Escolha o pet relacionado à denúncia.');
    }

    const pet = usePetStore
      .getState()
      .pets.find((entry) => entry.id === payload.petId || entry.remoteId === payload.petId);

    if (!pet?.remoteId) {
      throw new Error('Pet selecionado ainda nao foi sincronizado com a API.');
    }

    const response = await http.post<ApiEnvelope<ApiReport>>('/reports', {
      target_type: 'pet',
      target_id: Number(pet.remoteId),
      reason: payload.reason,
      description: payload.description,
    });

    const remoteReport = response.data?.result;
    if (!remoteReport) {
      throw new Error('A API nao retornou a denuncia criada.');
    }

    const report = mapRemoteReport(remoteReport);
    usePetStore.getState().mergeRemoteReports([report]);
    return report;
  },

  /** The API keeps its own copy of what was written. */
  async reportText(
    target: TextReportTarget,
    reason: TextReportReason,
    description: string,
  ) {
    await http.post('/reports', {
      target_type: target.type,
      target_id: Number(target.id),
      reason,
      description: description.trim() || null,
    });
  },

  async my() {
    const response = await http.get<ApiEnvelope<ApiReport[]>>('/reports/my');
    const reports = (response.data?.result ?? []).map((report) => mapRemoteReport(report));

    usePetStore.getState().mergeRemoteReports(reports);
    return reports;
  },
};
