import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiErrorMessage } from '../api/http';
import { PageHeader } from '../components/layout/page-header';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { FormError, FormField } from '../components/ui/form-field';
import { LoadMore } from '../components/ui/load-more';
import { LoginPrompt } from '../components/ui/login-prompt';
import { Notice } from '../components/ui/notice';
import { PushInvite } from '../components/ui/push-invite';
import { ReportForm } from '../components/ui/report-form';
import { VerifyEmailNotice } from '../components/ui/verify-email-notice';
import { useAuthStore } from '../context/auth-store';
import { useMessages } from '../hooks/use-messages';
import { conversationsService } from '../services/conversations-service';
import type { Conversation, PrivateMessage } from '../types/domain';
import { formatDateTime } from '../utils/format';

function MessageForm({
  conversationId,
  onSent,
}: {
  conversationId: string;
  onSent: (message: PrivateMessage) => void;
}) {
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSending(true);
    setError(null);

    try {
      onSent(await conversationsService.send(conversationId, content));
      setContent('');
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Não foi possível enviar agora.'));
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
      <FormField label="Sua mensagem">
        <textarea
          className="field min-h-20"
          maxLength={1000}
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
        {sending ? 'Enviando...' : 'Enviar'}
      </button>
    </form>
  );
}

function Messages({ conversation }: { conversation: Conversation }) {
  const { id, open, blockedByMe } = conversation;
  const { list, messages, add } = useMessages(id);
  const emailVerified = useAuthStore(
    (state) => state.currentUser?.emailVerified !== false,
  );
  const lastReceivedId = messages.filter((message) => !message.mine).at(-1)?.id;

  useEffect(() => {
    if (lastReceivedId) {
      // Opening the conversation again tries once more.
      conversationsService.markRead(id, lastReceivedId).catch(() => undefined);
    }
  }, [id, lastReceivedId]);

  if (list.loading) {
    return <LoadingState label="Carregando as mensagens" />;
  }

  if (list.failed) {
    return (
      <Notice tone="error">
        Não foi possível carregar as mensagens. Abra a conversa de novo.
      </Notice>
    );
  }

  return (
    <>
      {/* Reversed, so it opens at the end and stays there when a message arrives. */}
      <div
        aria-label="Mensagens"
        className="flex max-h-[55dvh] flex-col-reverse overflow-y-auto rounded-2xl border border-line bg-card p-4"
        role="log"
        tabIndex={0}
      >
        <div>
          <div className="mb-4">
            <LoadMore label="Ver mensagens anteriores" list={list} />
          </div>
          <ol className="space-y-3">
            {messages.map((message) => (
              <li
                key={message.id}
                className={`w-fit max-w-[85%] rounded-2xl px-4 py-2 ${message.mine ? 'ml-auto bg-care-soft' : 'border border-line'}`}
              >
                <span className="sr-only">
                  {message.mine ? 'Você' : conversation.with}:
                </span>
                <p className="wrap-anywhere whitespace-pre-line">
                  {message.content}
                </p>
                <p className="text-sm text-muted">
                  {formatDateTime(message.createdAt)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="mt-4">
        {blockedByMe ? (
          <Notice>
            Você bloqueou {conversation.with}. Desbloqueie para voltar a
            conversar.
          </Notice>
        ) : !open ? (
          <Notice>Esta conversa foi encerrada.</Notice>
        ) : emailVerified ? (
          <MessageForm conversationId={id} onSent={add} />
        ) : (
          <VerifyEmailNotice />
        )}
      </div>
    </>
  );
}

function ConversationActions({
  conversation,
  onChange,
}: {
  conversation: Conversation;
  onChange: (conversation: Conversation) => void;
}) {
  const { id, blockedByMe } = conversation;
  const [report, setReport] = useState<'closed' | 'open' | 'sent'>('closed');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleBlock = async () => {
    if (
      !blockedByMe &&
      !window.confirm(
        `Bloquear ${conversation.with}? Vocês não poderão mais trocar mensagens.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);

    try {
      onChange(await conversationsService.setBlocked(id, !blockedByMe));
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível mudar o bloqueio.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 border-t border-line pt-4">
      <div className="flex flex-wrap gap-5">
        <button
          className="min-h-11 font-semibold text-muted underline"
          disabled={busy}
          onClick={() => {
            void toggleBlock();
          }}
          type="button"
        >
          {blockedByMe ? 'Desbloquear' : 'Bloquear'}
        </button>
        {report === 'closed' ? (
          <button
            className="min-h-11 font-semibold text-danger underline"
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
          notice="A equipe vai receber uma cópia das últimas 50 mensagens desta conversa."
          target={{ type: 'conversation', id }}
          onClose={() => setReport('closed')}
          onSent={() => setReport('sent')}
        />
      ) : report === 'sent' ? (
        <Notice tone="success">
          Denúncia enviada. A equipe vai analisar esta conversa.
        </Notice>
      ) : null}
    </div>
  );
}

function ConversationView({ id }: { id: string }) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => conversationsService.get(id), [id]);

  useEffect(() => {
    let cancelled = false;

    load()
      .then((result) => {
        if (!cancelled) {
          setConversation(result);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [load]);

  if (failed) {
    return (
      <EmptyState
        description="Ela não existe ou você não participa dela."
        title="Não foi possível abrir a conversa"
      >
        <Link className="btn btn-quiet" to="/messages">
          Ver minhas conversas
        </Link>
      </EmptyState>
    );
  }

  if (!conversation) {
    return <LoadingState label="Abrindo a conversa" />;
  }

  const { pet } = conversation;

  return (
    <>
      <PageHeader title={conversation.with}>
        <Link className="link" to="/messages">
          Todas as conversas
        </Link>
      </PageHeader>
      <p className="-mt-4 mb-4">
        {conversation.offeredByMe
          ? 'Você ofereceu ajuda para '
          : `${conversation.with} ofereceu ajuda para `}
        {pet.hidden ? (
          pet.name
        ) : (
          <Link className="link" to={`/pets/${pet.slug}`}>
            {pet.name}
          </Link>
        )}
        .
      </p>
      <p className="mb-4 font-semibold text-act-strong">
        Não envie dinheiro. Se pedirem, denuncie. Combine a entrega em lugar
        público.
      </p>
      <Messages conversation={conversation} />
      {conversation.open ? (
        <div className="mt-6">
          <PushInvite />
        </div>
      ) : null}
      <ConversationActions
        conversation={conversation}
        onChange={setConversation}
      />
    </>
  );
}

export function ConversationPage() {
  const { id = '' } = useParams();
  const userId = useAuthStore((state) => state.currentUser?.id);

  return (
    <div className="page max-w-3xl">
      {userId ? (
        <ConversationView key={`${userId}-${id}`} id={id} />
      ) : (
        <LoginPrompt
          description="Só quem participa vê as mensagens."
          title="Entre para abrir a conversa"
        />
      )}
    </div>
  );
}
