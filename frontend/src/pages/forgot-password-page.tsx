import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiErrorMessage } from '../api/http';
import { AuthLayout } from '../components/layout/auth-layout';
import { FormError, FormField } from '../components/ui/form-field';
import { Notice } from '../components/ui/notice';
import { authService } from '../services/auth-service';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSentTo(null);

    try {
      await authService.requestPasswordReset(email);
      setSentTo(email);
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível enviar o link agora.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Esqueci minha senha">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <p className="text-muted">
          Informe o e-mail da sua conta. Enviaremos um link para você criar
          outra senha.
        </p>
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
        <FormError message={error} />
        {sentTo ? (
          <Notice tone="success">
            Se houver uma conta com {sentTo}, o link chega em instantes. Ele
            vale por 60 minutos. Confira também a caixa de spam.
          </Notice>
        ) : null}
        <button
          className="btn btn-act w-full"
          disabled={submitting}
          type="submit"
        >
          {submitting ? 'Enviando...' : 'Enviar link'}
        </button>
      </form>
      <p className="mt-6 text-muted">
        Lembrou a senha?{' '}
        <Link className="link" to="/login">
          Entrar
        </Link>
      </p>
    </AuthLayout>
  );
}
