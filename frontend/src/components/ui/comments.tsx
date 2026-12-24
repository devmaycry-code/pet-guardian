import { useCallback, useId, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiErrorMessage } from '../../api/http';
import { useAuthStore } from '../../context/auth-store';
import { commentReportReasons, reportReasonLabels } from '../../data/labels';
import { usePagedList } from '../../hooks/use-paged-list';
import { commentsService } from '../../services/comments-service';
import type {
  CommentReportReason,
  TimelineComment,
  TimelinePost,
} from '../../types/domain';
import { count, formatDate } from '../../utils/format';
import { FormError, FormField } from './form-field';
import { Icon } from './icons';
import { LoadMore } from './load-more';
import { Notice } from './notice';
import { VerifyEmailNotice } from './verify-email-notice';

/** Button with the total and, once open, the conversation about an update. */
export function Comments({
  post,
  initiallyOpen = false,
}: {
  post: TimelinePost;
  initiallyOpen?: boolean;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(initiallyOpen);
  const [total, setTotal] = useState(post.commentsCount ?? 0);

  return (
    <>
      <button
        aria-controls={open ? panelId : undefined}
        aria-expanded={open}
        aria-label={`Comentários de ${post.title}: ${total}`}
        className={`mt-1 inline-flex min-h-11 min-w-11 items-center gap-2 rounded-xl px-3 font-semibold tabular-nums transition-colors hover:bg-care-soft ${open ? 'text-care' : 'text-muted'}`}
        onClick={() => setOpen(!open)}
        type="button"
      >
        <Icon className="size-5" name="comment" />
        {total || 'Comentar'}
      </button>
      {open ? (
        <div className="order-last mt-2 basis-full" id={panelId}>
          <Conversation
            postId={post.id}
            onChange={(change) => setTotal((current) => current + change)}
          />
        </div>
      ) : null}
    </>
  );
}

function Conversation({
  postId,
  onChange,
}: {
  postId: string;
  onChange: (change: number) => void;
}) {
  const list = usePagedList(
    useCallback((page) => commentsService.list(postId, page), [postId]),
  );
  const [added, setAdded] = useState<TimelineComment[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);

  const known = new Set(added.map((comment) => comment.id));
  // The API sends the newest first; a conversation reads the other way.
  const comments = [
    ...list.items.filter((comment) => !known.has(comment.id)).reverse(),
    ...added,
  ].filter((comment) => !removedIds.includes(comment.id));

  return (
    <div className="max-w-prose space-y-4 rounded-2xl border border-line bg-card p-4">
      {list.loading ? (
        <div className="skeleton h-16" role="status">
          <span className="sr-only">Carregando os comentários</span>
        </div>
      ) : list.failed ? (
        <Notice tone="error">
          Não foi possível carregar os comentários. Feche e abra de novo.
        </Notice>
      ) : (
        <>
          <LoadMore label="Ver comentários anteriores" list={list} />
          {comments.length ? (
            <ul className="space-y-4">
              {comments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  onRemoved={() => {
                    setRemovedIds((ids) => [...ids, comment.id]);
                    onChange(-1);
                  }}
                />
              ))}
            </ul>
          ) : (
            <p className="text-muted">Seja a primeira pessoa a comentar.</p>
          )}
        </>
      )}
      <CommentForm
        postId={postId}
        onAdded={(comment) => {
          setAdded((current) => [...current, comment]);
          onChange(1);
        }}
      />
    </div>
  );
}

function CommentItem({
  comment,
  onRemoved,
}: {
  comment: TimelineComment;
  onRemoved: () => void;
}) {
  const signedIn = useAuthStore((state) => state.currentUser !== null);
  const [report, setReport] = useState<'closed' | 'open' | 'sent'>('closed');
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    if (!window.confirm('Excluir este comentário? Não dá para desfazer.')) {
      return;
    }
    setRemoving(true);
    setError(null);

    try {
      await commentsService.remove(comment.id);
      onRemoved();
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível excluir agora.'),
      );
      setRemoving(false);
    }
  };

  return (
    <li>
      <p className="flex flex-wrap items-center gap-x-2 text-sm">
        <strong className="text-base">{comment.author.name}</strong>
        {comment.author.caretaker ? (
          <span className="chip bg-care-soft text-care-deep">Cuida do pet</span>
        ) : null}
        <span className="text-muted">{formatDate(comment.createdAt)}</span>
      </p>
      <p className="wrap-anywhere whitespace-pre-line">{comment.content}</p>
      <div className="flex gap-5 text-sm">
        {comment.canDelete ? (
          <button
            aria-label={`Excluir o comentário de ${comment.author.name}`}
            className="min-h-11 font-semibold text-danger underline"
            disabled={removing}
            onClick={() => {
              void remove();
            }}
            type="button"
          >
            Excluir
          </button>
        ) : null}
        {signedIn && !comment.mine && report === 'closed' ? (
          <button
            aria-label={`Denunciar o comentário de ${comment.author.name}`}
            className="min-h-11 font-semibold text-muted underline"
            onClick={() => setReport('open')}
            type="button"
          >
            Denunciar
          </button>
        ) : null}
      </div>
      <FormError message={error} />
      {report === 'open' ? (
        <ReportForm
          commentId={comment.id}
          onClose={() => setReport('closed')}
          onSent={() => setReport('sent')}
        />
      ) : report === 'sent' ? (
        <Notice tone="success">
          Denúncia enviada. A equipe vai analisar este comentário.
        </Notice>
      ) : null}
    </li>
  );
}

function ReportForm({
  commentId,
  onClose,
  onSent,
}: {
  commentId: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const emailVerified = useAuthStore(
    (state) => state.currentUser?.emailVerified !== false,
  );
  const [reason, setReason] = useState<CommentReportReason>(
    commentReportReasons[0],
  );
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!emailVerified) {
    return <VerifyEmailNotice />;
  }

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSending(true);
    setError(null);

    try {
      await commentsService.report(commentId, reason, description);
      onSent();
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível denunciar agora.'),
      );
      setSending(false);
    }
  };

  return (
    <form
      className="mt-2 space-y-4 rounded-xl border border-line p-4"
      onSubmit={(event) => {
        void send(event);
      }}
    >
      <FormField label="Motivo da denúncia">
        <select
          className="field"
          value={reason}
          onChange={(event) =>
            setReason(event.target.value as CommentReportReason)
          }
        >
          {commentReportReasons.map((value) => (
            <option key={value} value={value}>
              {reportReasonLabels[value]}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Quer explicar melhor? (opcional)">
        <textarea
          className="field min-h-20"
          maxLength={2000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </FormField>
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-act" disabled={sending} type="submit">
          {sending ? 'Enviando...' : 'Enviar denúncia'}
        </button>
        <button className="btn btn-quiet" onClick={onClose} type="button">
          Cancelar
        </button>
      </div>
    </form>
  );
}

function CommentForm({
  postId,
  onAdded,
}: {
  postId: string;
  onAdded: (comment: TimelineComment) => void;
}) {
  const user = useAuthStore((state) => state.currentUser);
  const { pathname, search } = useLocation();
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return (
      <p>
        <Link className="link" state={{ from: pathname + search }} to="/login">
          Entre para comentar
        </Link>
      </p>
    );
  }

  if (user.emailVerified === false) {
    return <VerifyEmailNotice />;
  }

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSending(true);
    setError(null);

    try {
      onAdded(await commentsService.create(postId, content));
      setContent('');
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível comentar agora.'),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        void send(event);
      }}
    >
      <FormField
        hint={
          content.length > 400
            ? `Restam ${count(500 - content.length, 'letra', 'letras')}.`
            : undefined
        }
        label="Seu comentário"
      >
        <textarea
          className="field min-h-20"
          maxLength={500}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          required
        />
      </FormField>
      <FormError message={error} />
      <button
        className="btn btn-act"
        disabled={sending || !content.trim()}
        type="submit"
      >
        {sending ? 'Publicando...' : 'Comentar'}
      </button>
    </form>
  );
}
