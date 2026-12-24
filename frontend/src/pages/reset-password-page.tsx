import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiErrorMessage } from '../api/http';
import { AuthLayout } from '../components/layout/auth-layout';
import { FormError, FormField } from '../components/ui/form-field';
import { authService } from '../services/auth-service';

/** Opened from the link of the password e-mail. */
export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [invalid, setInvalid] = useState(!email || !token);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (
        (await authService.resetPassword({ email, token, password })) ===
        'invalid'
      ) {
        setInvalid(true);
        return;
      }
      void navigate('/login', {
        replace: true,
        state: { passwordReset: true },
      });
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível trocar a senha agora.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (invalid) {
    return (
      <AuthLayout title="Este link venceu ou não é válido">
        <p className="mb-6 text-muted">
          O link vale por 60 minutos e só funciona uma vez. Se você pediu mais
          de um, use o último que chegou.
        </p>
        <Link className="btn btn-act w-full" to="/forgot-password">
          Pedir outro link
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Criar nova senha">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <FormField label="E-mail">
          <input
            autoComplete="username"
            className="field"
            readOnly
            type="email"
            value={email}
          />
        </FormField>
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
        <p className="text-muted">
          Depois da troca, você precisará entrar de novo em todos os aparelhos.
        </p>
        <FormError message={error} />
        <button
          className="btn btn-act w-full"
          disabled={submitting}
          type="submit"
        >
          {submitting ? 'Salvando...' : 'Salvar nova senha'}
        </button>
      </form>
    </AuthLayout>
  );
}
