import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiErrorMessage } from '../../api/http';
import { helpLabels } from '../../data/labels';
import { helpService } from '../../services/help-service';
import type { HelpInfo, Pet, User } from '../../types/domain';
import { dashboardPathFor, managesPet } from '../../utils/access';
import { formatDate } from '../../utils/format';
import { FormError, FormField } from './form-field';
import { Notice } from './notice';
import { VerifyEmailNotice } from './verify-email-notice';

/** Open help request of a pet, with the form to offer help. Never involves money. */
export function HelpCard({
  pet,
  help,
  user,
}: {
  pet: Pet;
  help: HelpInfo;
  user: User | null;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentId, setSentId] = useState<string | null>(null);
  const conversationId = sentId ?? help.myConversationId;
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    setError(null);

    try {
      setSentId(await helpService.offer(pet, message));
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Não foi possível enviar agora.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mt-6 rounded-2xl border-2 border-act bg-card p-5 sm:p-8">
      <h2 className="text-3xl">{helpLabels[help.type]}</h2>
      <p className="mt-1 text-sm text-muted">
        Pedido feito em {formatDate(help.createdAt)}
      </p>
      <p className="mt-3 max-w-prose text-lg whitespace-pre-line">
        {help.description}
      </p>
      <p className="mt-4 font-semibold text-act-strong">
        Não envie dinheiro por mensagem. Se pedirem, denuncie.
      </p>

      <div className="mt-5">
        {managesPet(user, pet) ? (
          <Link className="btn btn-quiet" to={dashboardPathFor(user)}>
            Gerenciar o pedido
          </Link>
        ) : pet.hidden ? null : !user ? (
          <Link
            className="btn btn-act"
            state={{ from: `/pets/${pet.slug}` }}
            to="/login"
          >
            Entrar para ajudar
          </Link>
        ) : conversationId ? (
          <div className="space-y-4">
            {sentId ? (
              <Notice tone="success">
                Mensagem enviada. A resposta chega aqui, na conversa.
              </Notice>
            ) : null}
            <Link className="btn btn-act" to={`/messages/${conversationId}`}>
              Abrir a conversa
            </Link>
          </div>
        ) : user.emailVerified === false ? (
          <VerifyEmailNotice />
        ) : open ? (
          <form
            className="max-w-prose space-y-4"
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <FormField
              hint="Abre uma conversa privada. Quem cuida do pet vê seu primeiro nome, não o seu e-mail."
              label="Como você pode ajudar?"
            >
              <textarea
                className="field min-h-28"
                maxLength={1000}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                required
              />
            </FormField>
            <FormError message={error} />
            <button className="btn btn-act" disabled={sending} type="submit">
              {sending ? 'Enviando...' : 'Enviar mensagem'}
            </button>
          </form>
        ) : (
          <button
            className="btn btn-act"
            onClick={() => setOpen(true)}
            type="button"
          >
            Quero ajudar
          </button>
        )}
      </div>
    </section>
  );
}
