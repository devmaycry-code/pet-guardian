import { useCallback, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { AccountRestriction } from '../components/ui/account-restriction';
import { EmptyState } from '../components/ui/empty-state';
import { FormError } from '../components/ui/form-field';
import { Pager } from '../components/ui/pager';
import { PageHeader } from '../components/layout/page-header';
import { commentsService } from '../services/comments-service';
import { useAddressFilters } from '../hooks/use-address-filters';
import { useAdminList } from '../hooks/use-admin-list';
import {
  adminService,
  type AdminReport,
  type Responsible,
  type ResponsibleType,
  type ReviewStatus,
} from '../services/admin-service';
import { formatDate, formatDateTime } from '../utils/format';
import { reportReasonLabels } from '../data/labels';

const primaryButton = 'btn btn-care';
const secondaryButton = 'btn btn-quiet';

const responsibleLabels: Record<ResponsibleType, string> = {
  organization: 'ONGs',
  temporary_home: 'Lares temporários',
};

const statusLabels: Record<ReviewStatus, string> = {
  OPEN: 'Abertas',
  REVIEWING: 'Em análise',
  RESOLVED: 'Procedentes',
  DISMISSED: 'Improcedentes',
};

const targetLabels: Record<string, string> = {
  pet: 'Pet',
  organization: 'ONG',
  temporary_home: 'Lar temporário',
  comment: 'Comentário de',
  conversation: 'Conversa com',
};

export function ResponsiblesPanel() {
  const filters = useAddressFilters();
  const pageNumber = filters.page;
  const type: ResponsibleType =
    filters.get('type') === 'temporary_home'
      ? 'temporary_home'
      : 'organization';
  const verified = filters.get('verified') === '1';
  const { loading, page, actionError, busy, run } = useAdminList(
    useCallback(
      () => adminService.responsibles(type, verified, pageNumber),
      [type, verified, pageNumber],
    ),
  );

  const toggle = (target: Responsible) => {
    if (
      target.verified &&
      !window.confirm(
        `Revogar a verificação de ${target.name ?? 'este perfil'}? O selo some do perfil e dos pets.`,
      )
    ) {
      return;
    }

    void run(async () => {
      await adminService.setVerified(target, !target.verified);
      filters.set('page', 1);
    });
  };

  return (
    <section className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <select
          aria-label="Tipo de responsável"
          className="field"
          value={type}
          onChange={(event) => {
            filters.set('type', event.target.value);
          }}
        >
          {Object.entries(responsibleLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Situação"
          className="field"
          value={verified ? '1' : ''}
          onChange={(event) => {
            filters.set('verified', event.target.value);
          }}
        >
          <option value="">Aguardando verificação</option>
          <option value="1">Verificados</option>
        </select>
      </div>
      <FormError message={actionError} />
      {loading ? (
        <EmptyState title="Carregando" description="Buscando os perfis." />
      ) : !page ? (
        <EmptyState
          title="Falha ao carregar"
          description="Não foi possível buscar os perfis."
        />
      ) : page.data.length === 0 ? (
        <EmptyState
          title="Nada por aqui"
          description="Nenhum perfil nesta situação."
        />
      ) : (
        <>
          <div className="grid gap-4">
            {page.data.map((target) => (
              <article key={target.id} className="panel">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-2xl">{target.name}</h2>
                    <p className="text-sm text-muted">
                      {target.city}, {target.state} · Confiança{' '}
                      {target.trust_score}
                    </p>
                    <p className="mt-3">{target.description}</p>
                    <p className="mt-3 text-muted">
                      Responsável: {target.owner_name ?? 'não informado'} ·{' '}
                      {target.contact_email}
                      {target.phone ? ` · ${target.phone}` : ''}
                      {target.type === 'organization'
                        ? ` · CNPJ ${target.cnpj ?? 'não informado'}`
                        : ''}
                    </p>
                  </div>
                  <button
                    className={
                      target.verified ? secondaryButton : primaryButton
                    }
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
          <Pager
            page={page}
            onChange={(number) => filters.set('page', number)}
          />
        </>
      )}
    </section>
  );
}

function ReportedComment({
  comment,
  busy,
  onDelete,
}: {
  comment: NonNullable<AdminReport['comment']>;
  busy: boolean;
  onDelete: () => void;
}) {
  return (
    <>
      <blockquote className="max-w-prose border-l-4 border-line pl-4 wrap-anywhere whitespace-pre-line">
        {comment.text}
      </blockquote>
      <div className="flex flex-wrap items-center gap-4">
        {comment.exists ? (
          <>
            <Link
              className="link"
              to={`/pets/${comment.pet_slug}?update=${comment.update_id}&comments=1`}
            >
              Ver a conversa
            </Link>
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={onDelete}
              type="button"
            >
              Excluir comentário
            </button>
          </>
        ) : (
          <span className="font-semibold text-muted">Comentário excluído</span>
        )}
      </div>
    </>
  );
}

function ReportedConversation({
  messages,
}: {
  messages: NonNullable<AdminReport['conversation']>;
}) {
  return (
    <ol
      aria-label="Cópia da conversa"
      className="max-h-96 max-w-prose space-y-3 overflow-y-auto rounded-xl border border-line p-4"
      tabIndex={0}
    >
      {messages.map((message, index) => (
        <li key={index}>
          <p className="text-sm">
            <strong className={message.reported ? 'text-danger' : ''}>
              {message.author}
              {message.reported ? ' (denunciado)' : ''}
            </strong>{' '}
            <span className="text-muted">
              {formatDateTime(message.created_at)}
            </span>
          </p>
          <p className="wrap-anywhere whitespace-pre-line">{message.content}</p>
        </li>
      ))}
    </ol>
  );
}

function ReportCard({
  report,
  busy,
  onReview,
  onHide,
  onRestrict,
  onDeleteComment,
}: {
  report: AdminReport;
  busy: boolean;
  onHide: (hidden: boolean) => void;
  onRestrict: (restricted: boolean) => void;
  onDeleteComment: () => void;
  onReview: (status: Exclude<ReviewStatus, 'OPEN'>, note: string) => void;
}) {
  const [note, setNote] = useState(report.resolution_note ?? '');
  const target = targetLabels[report.target_type] ?? report.target_type;
  const reasons: Record<string, string> = reportReasonLabels;

  return (
    <article className="space-y-4 panel">
      <div>
        <h2 className="text-2xl">
          {report.author ? target : `${target}:`}{' '}
          {report.target_name ?? `#${report.target_id} (não encontrado)`}
        </h2>
        <p className="text-sm text-muted">
          {reasons[report.reason] ?? report.reason} · {report.reporter_name} ·{' '}
          {formatDate(report.created_at)}
        </p>
      </div>
      {report.description ? (
        <p className="max-w-prose">{report.description}</p>
      ) : null}
      {report.comment ? (
        <ReportedComment
          busy={busy}
          comment={report.comment}
          onDelete={onDeleteComment}
        />
      ) : null}
      {report.conversation ? (
        <ReportedConversation messages={report.conversation} />
      ) : null}
      {report.author ? (
        <AccountRestriction
          busy={busy}
          restricted={report.author.restricted}
          onChange={onRestrict}
        />
      ) : null}
      {report.target_slug ? (
        <div className="flex flex-wrap items-center gap-4">
          <Link className="link" to={`/pets/${report.target_slug}`}>
            Abrir o perfil
          </Link>
          <button
            className={
              report.target_hidden ? secondaryButton : 'btn btn-danger'
            }
            disabled={busy}
            onClick={() => onHide(!report.target_hidden)}
            type="button"
          >
            {report.target_hidden ? 'Devolver ao ar' : 'Tirar do ar'}
          </button>
          {report.target_hidden ? (
            <span className="font-semibold text-danger">Perfil fora do ar</span>
          ) : null}
        </div>
      ) : null}
      <textarea
        aria-label="Justificativa da decisão"
        className="field min-h-24"
        maxLength={2000}
        placeholder="Justificativa (obrigatória para concluir)"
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
            Colocar em análise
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

export function ReportsPanel() {
  const filters = useAddressFilters();
  const pageNumber = filters.page;
  const requested = filters.get('status');
  const status = Object.hasOwn(statusLabels, requested)
    ? (requested as ReviewStatus)
    : 'OPEN';
  const { loading, page, actionError, busy, run } = useAdminList(
    useCallback(
      () => adminService.reports(status, pageNumber),
      [status, pageNumber],
    ),
  );

  return (
    <section className="space-y-5">
      <select
        aria-label="Situação das denúncias"
        className="field"
        value={status}
        onChange={(event) => {
          filters.set('status', event.target.value);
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
        <EmptyState title="Carregando" description="Buscando as denúncias." />
      ) : !page ? (
        <EmptyState
          title="Falha ao carregar"
          description="Não foi possível buscar as denúncias."
        />
      ) : page.data.length === 0 ? (
        <EmptyState
          title="Nada por aqui"
          description="Nenhuma denúncia nesta situação."
        />
      ) : (
        <>
          <div className="grid gap-4">
            {page.data.map((report) => (
              <ReportCard
                key={report.id}
                busy={busy}
                report={report}
                onRestrict={(restricted) => {
                  const { author } = report;
                  if (author) {
                    void run(() =>
                      adminService.setRestricted(author.id, restricted),
                    );
                  }
                }}
                onDeleteComment={() => {
                  void run(() =>
                    commentsService.remove(String(report.target_id)),
                  );
                }}
                onHide={(hidden) => {
                  void run(() =>
                    adminService.setPetHidden(report.target_id, hidden),
                  );
                }}
                onReview={(nextStatus, note) => {
                  void run(async () => {
                    await adminService.reviewReport(
                      report.id,
                      nextStatus,
                      note,
                    );
                    filters.set('page', 1);
                  });
                }}
              />
            ))}
          </div>
          <Pager
            page={page}
            onChange={(number) => filters.set('page', number)}
          />
        </>
      )}
    </section>
  );
}

export function AdminPage() {
  return (
    <div className="page max-w-4xl">
      <PageHeader
        description="Veja o que espera a equipe, encontre contas e decida sobre as denúncias."
        title="Análise da equipe"
      />
      <nav aria-label="Análise" className="mb-6 flex flex-wrap gap-2">
        {[
          ['/admin', 'Início'],
          ['/admin/users', 'Usuários'],
          ['/admin/responsibles', 'Responsáveis'],
          ['/admin/reports', 'Denúncias'],
        ].map(([to, label]) => (
          <NavLink
            key={to}
            className={({ isActive }) =>
              isActive ? primaryButton : secondaryButton
            }
            end
            to={to}
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
