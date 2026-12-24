import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { apiErrorMessage } from '../api/http';
import { PageHeader } from '../components/layout/page-header';
import { FormError, FormField } from '../components/ui/form-field';
import { LoginPrompt } from '../components/ui/login-prompt';
import { Notice } from '../components/ui/notice';
import { NotificationPreferences } from '../components/ui/notification-preferences';
import { useAuthStore } from '../context/auth-store';
import { authService } from '../services/auth-service';
import type { User } from '../types/domain';

/** Form of one account change; every change asks for the current password. */
function AccountForm({
  title,
  description,
  submitLabel,
  submitClass = 'btn-act',
  children,
  save,
}: {
  title: string;
  description: ReactNode;
  submitLabel: string;
  submitClass?: string;
  children: ReactNode;
  /** Applies the change and returns the message shown afterwards. */
  save: (currentPassword: string) => Promise<string>;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      setMessage(await save(currentPassword));
      setCurrentPassword('');
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Não foi possível salvar agora.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="min-w-0 rounded-2xl border border-line bg-card p-6">
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-2 mb-6 break-words text-muted">{description}</p>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        {children}
        <FormField label="Senha atual">
          <input
            autoComplete="current-password"
            className="field"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
        </FormField>
        <FormError message={error} />
        {message ? <Notice tone="success">{message}</Notice> : null}
        <button
          className={`btn ${submitClass}`}
          disabled={submitting}
          type="submit"
        >
          {submitting ? 'Salvando...' : submitLabel}
        </button>
      </form>
    </section>
  );
}

function AccountForms({
  user,
  onDeleted,
}: {
  user: User;
  onDeleted: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <AccountForm
          description={
            <>
              Hoje sua conta usa <strong>{user.email}</strong>.
            </>
          }
          save={async (currentPassword) => {
            await authService.requestEmailChange({ email, currentPassword });
            setEmail('');
            return `Enviamos um link para ${email}. O e-mail da conta só muda quando você abrir esse link.`;
          }}
          submitLabel="Trocar e-mail"
          title="E-mail"
        >
          <FormField label="Novo e-mail">
            <input
              autoComplete="email"
              className="field"
              maxLength={160}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </FormField>
        </AccountForm>
        <AccountForm
          description="Ao trocar a senha, você sai da conta nos outros aparelhos e continua neste."
          save={async (currentPassword) => {
            await authService.changePassword({ password, currentPassword });
            setPassword('');
            return 'Senha alterada.';
          }}
          submitLabel="Trocar senha"
          title="Senha"
        >
          <FormField hint="Use pelo menos 8 caracteres." label="Nova senha">
            <input
              autoComplete="new-password"
              className="field"
              minLength={8}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </FormField>
        </AccountForm>
      </div>
      <p className="mt-6 text-muted">
        Não lembra a senha atual?{' '}
        <Link className="link" to="/forgot-password">
          Criar outra pelo e-mail
        </Link>
      </p>
      <NotificationPreferences user={user} />
      {user.role === 'admin' ? null : (
        <div className="mt-6">
          <AccountForm
            description="Apaga para sempre a conta, os pets que você cuida com fotos e novidades, inclusive os que estão em memória, seus comentários e suas conversas. As conversas somem também para a outra pessoa."
            save={async (currentPassword) => {
              await authService.deleteAccount(currentPassword);
              onDeleted();
              return 'Conta excluída.';
            }}
            submitClass="btn-danger"
            submitLabel="Excluir conta"
            title="Excluir conta"
          >
            <label className="flex min-h-12 cursor-pointer items-center gap-3">
              <input
                className="size-5 shrink-0 accent-care"
                required
                type="checkbox"
              />
              Entendo que não há como desfazer.
            </label>
          </AccountForm>
        </div>
      )}
      {/* On phones the header has no room for it. */}
      <button
        className="btn btn-quiet mt-6 w-full sm:hidden"
        onClick={() => {
          void authService.logout();
        }}
        type="button"
      >
        Sair da conta
      </button>
    </>
  );
}

export function AccountPage() {
  const user = useAuthStore((state) => state.currentUser);
  const [deleted, setDeleted] = useState(false);

  return (
    <div className="page">
      <PageHeader
        description="Seu acesso e o que você quer receber."
        title="Minha conta"
      />
      {user ? (
        <AccountForms user={user} onDeleted={() => setDeleted(true)} />
      ) : deleted ? (
        <Notice tone="success">
          Sua conta foi excluída. Obrigado por ter cuidado dos animais com a
          gente.
        </Notice>
      ) : (
        <LoginPrompt
          description="Depois de entrar, você pode trocar o e-mail e a senha."
          title="Entre para ver sua conta"
        />
      )}
    </div>
  );
}
