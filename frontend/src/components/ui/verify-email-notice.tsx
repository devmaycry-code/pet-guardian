import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiErrorMessage } from '../../api/http';
import { useAuthStore } from '../../context/auth-store';
import { authService } from '../../services/auth-service';
import { Notice } from './notice';

/** Banner of accounts whose e-mail is not confirmed yet, with ways to move on. */
export function VerifyEmailBanner() {
  const user = useAuthStore((state) => state.currentUser);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (user?.emailVerified !== false) {
    return null;
  }

  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setMessage(null);
    setMessage(await action());
    setBusy(false);
  };

  const resend = async () => {
    try {
      await authService.resendConfirmation();
      return 'Enviamos um novo link. Confira também a caixa de spam.';
    } catch (error) {
      return apiErrorMessage(
        error,
        'Não foi possível enviar agora. Aguarde um minuto e tente de novo.',
      );
    }
  };

  const check = async () => {
    const current = await authService.restoreSession();
    return current?.emailVerified === false
      ? 'Este e-mail ainda não foi confirmado.'
      : null;
  };

  return (
    <section
      aria-label="Confirmação de e-mail"
      className="border-b border-line bg-act-soft text-act-strong"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
        <p className="min-w-0 flex-1 basis-80 break-words">
          <strong>Confirme seu e-mail</strong> para publicar e ajudar. Enviamos
          um link para {user.email}.{' '}
          <Link className="font-semibold underline" to="/account">
            E-mail errado? Corrigir
          </Link>
        </p>
        <div className="flex gap-5">
          <button
            className="min-h-11 font-semibold underline"
            disabled={busy}
            onClick={() => {
              void run(resend);
            }}
            type="button"
          >
            Reenviar
          </button>
          <button
            className="min-h-11 font-semibold underline"
            disabled={busy}
            onClick={() => {
              void run(check);
            }}
            type="button"
          >
            Já confirmei
          </button>
        </div>
        <p className="basis-full font-semibold empty:hidden" role="status">
          {message}
        </p>
      </div>
    </section>
  );
}

/** Takes the place of a form that requires a confirmed e-mail. */
export function VerifyEmailNotice() {
  return (
    <Notice tone="warning">
      Confirme seu e-mail para continuar. O link está na mensagem que enviamos;
      se ela não chegou, peça outra no topo da página.
    </Notice>
  );
}
