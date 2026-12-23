import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FormError, FormField } from '../components/ui/form-field';
import { LoginPrompt } from '../components/ui/login-prompt';
import { Notice } from '../components/ui/notice';
import { PageHeader } from '../components/layout/page-header';
import { useAuthStore } from '../context/auth-store';
import { usePetStore } from '../context/pet-store';
import { apiErrorMessage } from '../api/http';
import { reportsService } from '../services/reports-service';
import type { ReportReason } from '../types/domain';
import { formatDate } from '../utils/format';
import { reportReasonLabels, reportStatusLabels } from '../data/labels';

const reasons = Object.entries(reportReasonLabels).map(([value, label]) => ({
  value,
  label,
}));

export function ReportsPage() {
  const [searchParams] = useSearchParams();
  const currentUser = useAuthStore((state) => state.currentUser);
  const pets = usePetStore((state) => state.pets);
  const reports = usePetStore((state) => state.reports);
  const petIdFromQuery = searchParams.get('petId') ?? '';

  const [petId, setPetId] = useState(petIdFromQuery);
  const [reason, setReason] = useState<ReportReason>('missing_accountability');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    let cancelled = false;

    void reportsService
      .my()
      .then(() => {
        if (!cancelled) {
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Não foi possível carregar suas denúncias.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitted(false);
    setSubmitting(true);

    try {
      await reportsService.create({
        petId: petId || undefined,
        reason,
        description,
      });
      setDescription('');
      setSubmitted(true);
    } catch (requestError) {
      setError(
        apiErrorMessage(
          requestError,
          'Não foi possível enviar a denúncia agora.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page max-w-4xl">
      <PageHeader
        description="Conte o que você viu. A equipe analisa cada caso e registra uma justificativa."
        title="Fazer uma denúncia"
      />
      {!currentUser ? (
        <LoginPrompt
          description="Pedimos login para evitar denúncias falsas e para você acompanhar a resposta."
          title="Entre para denunciar"
        />
      ) : (
        <>
          <form
            className="panel space-y-5"
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="Pet">
                <select
                  className="field"
                  value={petId}
                  onChange={(event) => setPetId(event.target.value)}
                  required
                >
                  <option value="">Escolha o pet</option>
                  {pets.map((pet) => (
                    <option key={pet.id} value={pet.id}>
                      {pet.name} ({pet.city})
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Motivo">
                <select
                  className="field"
                  value={reason}
                  onChange={(event) =>
                    setReason(event.target.value as ReportReason)
                  }
                >
                  {reasons.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
            <FormField
              hint="Datas, links e valores ajudam na análise."
              label="O que aconteceu?"
            >
              <textarea
                className="field min-h-40"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
              />
            </FormField>
            <FormError message={error} />
            {submitted ? (
              <Notice tone="success">
                Denúncia enviada. Acompanhe a situação abaixo.
              </Notice>
            ) : null}
            <button className="btn btn-act" disabled={submitting} type="submit">
              {submitting ? 'Enviando...' : 'Enviar denúncia'}
            </button>
          </form>

          <section className="mt-12">
            <h2 className="mb-4 text-3xl">Suas denúncias</h2>
            {loading ? (
              <div className="skeleton h-28" />
            ) : reports.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {reports.map((report) => (
                  <li key={report.id} className="py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-sans font-semibold">
                        {reportReasonLabels[report.reason] ?? report.reason}
                      </h3>
                      <span className="chip bg-trust-soft text-trust">
                        {reportStatusLabels[report.status]}
                      </span>
                    </div>
                    <p className="mt-1">{report.description}</p>
                    <p className="mt-1 text-sm text-muted">
                      {formatDate(report.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">
                Você ainda não enviou nenhuma denúncia.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
