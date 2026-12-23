import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FormError, FormField, fieldClassName } from '../components/form-field';
import { authService, type RegistrationRole } from '../services/auth-service';
import { apiErrorMessage } from '../services/http';
import { homePathFor } from '../utils/access';

export function RegisterPage() {
  const navigate = useNavigate();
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
      void navigate(homePathFor(user));
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Nao foi possivel criar a conta agora.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10 md:py-16">
      <form
        className="space-y-4 rounded-[2.5rem] bg-white p-6 shadow-[0_22px_55px_rgba(117,97,70,0.1)] md:p-8"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <h1 className="font-display text-4xl text-brand-ink">Criar conta</h1>
        <FormField label="Tipo de conta">
          <select
            className={fieldClassName}
            value={role}
            onChange={(event) => setRole(event.target.value as RegistrationRole)}
          >
            <option value="USER">Quero acompanhar e apoiar pets</option>
            <option value="ONG">Represento uma ONG</option>
            <option value="TEMPORARY_HOME">Tenho um lar temporario</option>
          </select>
        </FormField>
        <FormField label="Nome">
          <input
            autoComplete="name"
            className={fieldClassName}
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </FormField>
        <FormField label="Email">
          <input
            autoComplete="email"
            className={fieldClassName}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </FormField>
        <FormField label="Senha (minimo de 8 caracteres)">
          <input
            autoComplete="new-password"
            className={fieldClassName}
            minLength={8}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </FormField>
        <FormError message={error} />
        <button
          className="rounded-full bg-brand-orange px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-orange-strong disabled:opacity-60"
          disabled={submitting}
          type="submit"
        >
          {submitting ? 'Criando...' : 'Criar conta'}
        </button>
        <p className="text-sm text-brand-muted">
          Ja tem conta?{' '}
          <Link className="font-semibold text-brand-orange-strong" to="/login">
            Entrar
          </Link>
        </p>
      </form>
    </div>
  );
}
