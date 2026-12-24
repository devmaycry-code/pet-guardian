import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/layout/auth-layout';
import { FormError, FormField } from '../components/ui/form-field';
import { GoogleSignIn } from '../components/ui/google-sign-in';
import { authService, type RegistrationRole } from '../services/auth-service';
import { apiErrorMessage } from '../api/http';
import { pathAfterLogin } from '../utils/access';

const accountTypes: [RegistrationRole, string][] = [
  ['USER', 'Tenho um pet ou quero ajudar outros'],
  ['ONG', 'Represento uma ONG'],
  ['TEMPORARY_HOME', 'Tenho um lar temporário'],
];

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RegistrationRole>('USER');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const user = await authService.register({ name, email, password, role });
      void navigate(pathAfterLogin(user, location.state));
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível criar a conta agora.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Criar conta">
      <fieldset className="mb-5" disabled={submitting}>
        <legend className="mb-1.5 font-semibold">
          Como você quer participar?
        </legend>
        <div className="grid gap-2">
          {accountTypes.map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-[#8fa497] px-3.5 py-2 has-checked:border-care has-checked:bg-care-soft"
            >
              <input
                checked={role === value}
                className="size-4 accent-care"
                name="role"
                type="radio"
                value={value}
                onChange={() => setRole(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mb-5 text-muted">
        Ao criar a conta, você diz que tem 18 anos ou mais e concorda com os{' '}
        <Link className="link" to="/terms">
          termos de uso
        </Link>{' '}
        e a{' '}
        <Link className="link" to="/privacy">
          política de privacidade
        </Link>
        .
      </p>
      <GoogleSignIn role={role} busy={submitting} setBusy={setSubmitting} />
      <form
        className="space-y-5"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <FormField
          label={role === 'USER' ? 'Seu nome' : 'Nome da pessoa responsável'}
        >
          <input
            autoComplete="name"
            className="field"
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </FormField>
        <FormField label="E-mail">
          <input
            autoComplete="email"
            className="field"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </FormField>
        <FormField hint="Use pelo menos 8 caracteres." label="Senha">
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
        <FormError message={error} />
        <button
          className="btn btn-act w-full"
          disabled={submitting}
          type="submit"
        >
          {submitting ? 'Criando conta...' : 'Criar conta'}
        </button>
      </form>
      <p className="mt-6 text-muted">
        Já tem conta?{' '}
        <Link className="link" state={location.state as unknown} to="/login">
          Entrar
        </Link>
      </p>
    </AuthLayout>
  );
}
