import axios from 'axios';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiErrorMessage } from '../../api/http';
import {
  authService,
  type RegistrationRole,
} from '../../services/auth-service';
import { pathAfterLogin } from '../../utils/access';
import { FormError, FormField } from './form-field';

type GoogleId = {
  initialize(options: {
    client_id: string;
    nonce: string;
    callback: (result: { credential: string }) => void;
  }): void;
  renderButton(
    container: HTMLElement,
    options: Record<string, string | number>,
  ): void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let loading: Promise<GoogleId> | undefined;

function loadGoogle() {
  if (window.google) return Promise.resolve(window.google.accounts.id);
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client?hl=pt-BR';
    script.async = true;
    const failed = () =>
      reject(new Error('Google Identity Services indisponível.'));
    script.onload = () =>
      window.google ? resolve(window.google.accounts.id) : failed();
    script.onerror = failed;
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

type Props = {
  role?: RegistrationRole;
  busy: boolean;
  setBusy: (busy: boolean) => void;
};

export function GoogleSignIn({ role = 'USER', busy, setBusy }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const button = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const login = async (credential: string, password?: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const user = await authService.loginWithGoogle(
        credential,
        role,
        password,
      );
      void navigate(pathAfterLogin(user, location.state));
    } catch (reason) {
      if (
        axios.isAxiosError<{ errors?: { password?: string[] } }>(reason) &&
        reason.response?.data?.errors?.password
      ) {
        setPending(credential);
        if (password) setError(apiErrorMessage(reason, 'Confira sua senha.'));
      } else {
        setPending(null);
        setError(
          apiErrorMessage(
            reason,
            'Não foi possível entrar com o Google. Tente novamente.',
          ),
        );
        setAttempt((value) => value + 1);
      }
    } finally {
      setBusy(false);
    }
  };

  const onCredential = useEffectEvent((credential: string) => {
    void login(credential);
  });

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      const options = await authService.googleOptions();
      if (!active || !options) return;
      const google = await loadGoogle();
      if (!active || !button.current) return;
      google.initialize({
        ...options,
        callback: ({ credential }) => {
          if (active) onCredential(credential);
        },
      });
      button.current.replaceChildren();
      google.renderButton(button.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        locale: 'pt_BR',
        width: Math.min(button.current.clientWidth, 400),
      });
      setReady(true);
    };
    void initialize().catch(() => {
      if (active)
        setError('Não foi possível carregar o Google. Use o e-mail e a senha.');
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <div className={ready || error ? 'mb-5 space-y-4' : undefined}>
      <div
        ref={button}
        hidden={!!pending}
        inert={busy}
        className="overflow-hidden"
      />
      {pending && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const password = new FormData(event.currentTarget).get('password');
            if (typeof password === 'string') void login(pending, password);
          }}
        >
          <p>
            Já existe uma conta com esse e-mail. Confirme a senha do PetGuardian
            para vincular o Google.
          </p>
          <FormField label="Senha do PetGuardian">
            <input
              className="field"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </FormField>
          <button className="btn btn-act w-full" disabled={busy} type="submit">
            Vincular e entrar
          </button>
          <button
            className="link"
            disabled={busy}
            type="button"
            onClick={() => {
              setPending(null);
              setError(null);
            }}
          >
            Cancelar
          </button>
        </form>
      )}
      <FormError message={error} />
      {ready && (
        <div className="flex items-center gap-3 text-sm text-muted">
          <span className="flex-1 border-t border-line" />
          ou use seu e-mail
          <span className="flex-1 border-t border-line" />
        </div>
      )}
    </div>
  );
}
