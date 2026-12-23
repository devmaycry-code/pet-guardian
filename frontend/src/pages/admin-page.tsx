import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../components/empty-state';
import { FormError, fieldClassName, textareaClassName } from '../components/form-field';
import {
  adminService,
  type AdminReport,
  type Page,
  type Responsible,
  type ResponsibleType,
  type ReviewStatus,
} from '../services/admin-service';
import { apiErrorMessage } from '../services/http';
import { formatDate } from '../utils/format';
import { reportReasonLabels } from '../utils/labels';

const primaryButton =
  'rounded-full bg-brand-sage px-4 py-2 text-sm font-semibold text-white disabled:opacity-60';
const secondaryButton =
  'rounded-full border border-brand-line bg-white px-4 py-2 text-sm font-semibold text-brand-ink disabled:opacity-60';

const responsibleLabels: Record<ResponsibleType, string> = {
  organization: 'ONGs',
  temporary_home: 'Lares temporarios',
};

const statusLabels: Record<ReviewStatus, string> = {
  OPEN: 'Abertas',
  REVIEWING: 'Em analise',
  RESOLVED: 'Procedentes',
  DISMISSED: 'Improcedentes',
};

const targetLabels: Record<string, string> = {
  pet: 'Pet',
  organization: 'ONG',
  temporary_home: 'Lar temporario',
};

/** Carrega uma pagina e recarrega quando `load` (memoizada) muda ou apos uma acao. */
function usePage<T>(load: () => Promise<Page<T>>) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ load: unknown; page: Page<T> | null } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    load()
      .then((page) => {
        if (!cancelled) {
          setResult({ load, page });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ load, page: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [load, version]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      setVersion((current) => current + 1);
    } catch (error) {
      setActionError(apiErrorMessage(error, 'Nao foi possivel concluir a acao.'));
    } finally {
      setBusy(false);
    }
  };

  return { loading: result?.load !== load, page: result?.page ?? null, actionError, busy, run };
}

function Pager({ page, onChange }: { page: Page<unknown>; onChange: (page: number) => void }) {
  const { current_page: current, last_page: last } = page.meta;

  return last > 1 ? (
    <div className="mt-6 flex items-center gap-3 text-sm text-brand-muted">
      <button
        className={secondaryButton}
        disabled={current <= 1}
        onClick={() => onChange(current - 1)}
        type="button"
      >
        Anterior
      </button>
      Pagina {current} de {last}
      <button
        className={secondaryButton}
        disabled={current >= last}
        onClick={() => onChange(current + 1)}
        type="button"
      >
        Proxima
      </button>
    </div>
  ) : null;
}

function ResponsiblesPanel() {
  const [type, setType] = useState<ResponsibleType>('organization');
  const [verified, setVerified] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);
  const { loading, page, actionError, busy, run } = usePage(
    useCallback(
      () => adminService.responsibles(type, verified, pageNumber),
      [type, verified, pageNumber],
    ),
  );

  const toggle = (target: Responsible) => {
    if (
      target.verified &&
      !window.confirm(`Revogar a verificacao de ${target.name ?? 'este perfil'}? Novos apoios serao bloqueados.`)
    ) {
      return;
    }

    void run(async () => {
      await adminService.setVerified(target, !target.verified);
      setPageNumber(1);
    });
  };

  return (
    <section className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <select
          aria-label="Tipo de responsavel"
          className={fieldClassName}
          value={type}
          onChange={(event) => {
            setType(event.target.value as ResponsibleType);
            setPageNumber(1);
          }}
        >
          {Object.entries(responsibleLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Situacao"
          className={fieldClassName}
          value={verified ? 'verified' : 'pending'}
          onChange={(event) => {
            setVerified(event.target.value === 'verified');
            setPageNumber(1);
          }}
        >
          <option value="pending">Aguardando verificacao</option>
          <option value="verified">Verificados</option>
        </select>
      </div>
      <FormError message={actionError} />
      {loading ? (
        <EmptyState title="Carregando" description="Buscando os perfis." />
      ) : !page ? (
        <EmptyState title="Falha ao carregar" description="Nao foi possivel buscar os perfis." />
      ) : page.data.length === 0 ? (
        <EmptyState title="Nada por aqui" description="Nenhum perfil nesta situacao." />
      ) : (
        <>
          <div className="grid gap-4">
            {page.data.map((target) => (
              <article key={target.id} className="rounded-[1.75rem] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-2xl text-brand-ink">{target.name}</h2>
                    <p className="text-sm text-brand-muted">
                      {target.city}, {target.state} · Confianca {target.trust_score}
                    </p>
                    <p className="mt-3 text-sm leading-6 text-brand-ink">{target.description}</p>
                    <p className="mt-3 text-sm leading-6 text-brand-muted">
                      Responsavel: {target.owner_name ?? 'nao informado'} · {target.contact_email}
                      {target.phone ? ` · ${target.phone}` : ''}
                      {target.type === 'organization'
                        ? ` · CNPJ ${target.cnpj ?? 'nao informado'}`
                        : ''}
                    </p>
                  </div>
                  <button
                    className={target.verified ? secondaryButton : primaryButton}
                    disabled={busy}
                    onClick={() => toggle(target)}
                    type="button"
                  >
                    {target.verified ? 'Revogar' : 'Verificar'}
                  </button>
                </div>
              </article>
            ))}
          </div>
          <Pager page={page} onChange={setPageNumber} />
        </>
      )}
    </section>
  );
}

function ReportCard({
  report,
  busy,
  onReview,
}: {
  report: AdminReport;
  busy: boolean;
  onReview: (status: Exclude<ReviewStatus, 'OPEN'>, note: string) => void;
}) {
  const [note, setNote] = useState(report.resolution_note ?? '');
  const target = targetLabels[report.target_type] ?? report.target_type;
  const reasons: Record<string, string> = reportReasonLabels;

  return (
    <article className="space-y-4 rounded-[1.75rem] bg-white p-5">
      <div>
        <h2 className="font-display text-2xl text-brand-ink">
          {target}: {report.target_name ?? `#${report.target_id} (nao encontrado)`}
        </h2>
        <p className="text-sm text-brand-muted">
          {reasons[report.reason] ?? report.reason} · {report.reporter_name} ·{' '}
          {formatDate(report.created_at)}
        </p>
      </div>
      <p className="text-sm leading-6 text-brand-ink">{report.description}</p>
      <textarea
        aria-label="Justificativa da decisao"
        className={textareaClassName}
        maxLength={2000}
        placeholder="Justificativa (obrigatoria para concluir)"
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {report.status === 'OPEN' ? (
          <button
            className={secondaryButton}
            disabled={busy}
            onClick={() => onReview('REVIEWING', note)}
            type="button"
          >
            Colocar em analise
          </button>
        ) : null}
        {report.status !== 'RESOLVED' ? (
          <button
            className={primaryButton}
            disabled={busy || !note.trim()}
            onClick={() => onReview('RESOLVED', note)}
            type="button"
          >
            Procedente
          </button>
        ) : null}
        {report.status !== 'DISMISSED' ? (
          <button
            className={secondaryButton}
            disabled={busy || !note.trim()}
            onClick={() => onReview('DISMISSED', note)}
            type="button"
          >
            Improcedente
          </button>
        ) : null}
      </div>
    </article>
  );
}

function ReportsPanel() {
  const [status, setStatus] = useState<ReviewStatus>('OPEN');
  const [pageNumber, setPageNumber] = useState(1);
  const { loading, page, actionError, busy, run } = usePage(
    useCallback(() => adminService.reports(status, pageNumber), [status, pageNumber]),
  );

  return (
    <section className="space-y-5">
      <select
        aria-label="Situacao das denuncias"
        className={fieldClassName}
        value={status}
        onChange={(event) => {
          setStatus(event.target.value as ReviewStatus);
          setPageNumber(1);
        }}
      >
        {Object.entries(statusLabels).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <FormError message={actionError} />
      {loading ? (
        <EmptyState title="Carregando" description="Buscando as denuncias." />
      ) : !page ? (
        <EmptyState title="Falha ao carregar" description="Nao foi possivel buscar as denuncias." />
      ) : page.data.length === 0 ? (
        <EmptyState title="Nada por aqui" description="Nenhuma denuncia nesta situacao." />
      ) : (
        <>
          <div className="grid gap-4">
            {page.data.map((report) => (
              <ReportCard
                key={report.id}
                busy={busy}
                report={report}
                onReview={(nextStatus, note) => {
                  void run(async () => {
                    await adminService.reviewReport(report.id, nextStatus, note);
                    setPageNumber(1);
                  });
                }}
              />
            ))}
          </div>
          <Pager page={page} onChange={setPageNumber} />
        </>
      )}
    </section>
  );
}

export function AdminPage() {
  const [tab, setTab] = useState<'responsibles' | 'reports'>('responsibles');

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 md:py-16">
      <h1 className="font-display text-5xl text-brand-ink">Administracao</h1>
      <div className="flex gap-2">
        {(['responsibles', 'reports'] as const).map((value) => (
          <button
            key={value}
            aria-pressed={tab === value}
            className={tab === value ? primaryButton : secondaryButton}
            onClick={() => setTab(value)}
            type="button"
          >
            {value === 'responsibles' ? 'Responsaveis' : 'Denuncias'}
          </button>
        ))}
      </div>
      {tab === 'responsibles' ? <ResponsiblesPanel /> : <ReportsPanel />}
    </div>
  );
}
