import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/layout/auth-layout';
import { FormError, FormField } from '../components/ui/form-field';
import { GoogleSignIn } from '../components/ui/google-sign-in';
import { Notice } from '../components/ui/notice';
import { authService } from '../services/auth-service';
import { pathAfterLogin } from '../utils/access';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const user = await authService.login({ email, password });
      void navigate(pathAfterLogin(user, location.state));
    } catch {
      setError('E-mail ou senha incorretos.');
    } finally {
      setLoading(false);
    }
  };

  const passwordReset =
    (location.state as { passwordReset?: unknown } | null)?.passwordReset ===
    true;

  return (
    <AuthLayout title="Entrar">
      {passwordReset ? (
        <div className="mb-5">
          <Notice tone="success">
            Senha alterada. Entre com a nova senha.
          </Notice>
        </div>
      ) : null}
      <GoogleSignIn busy={loading} setBusy={setLoading} />
      <form
        className="space-y-5"
        onSubmit={(event) => {
          void handleLogin(event);
        }}
      >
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
        <FormField label="Senha">
          <input
            autoComplete="current-password"
            className="field"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </FormField>
        <FormError message={error} />
        <button className="btn btn-act w-full" disabled={loading} type="submit">
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
      <p className="mt-6">
        <Link className="link" to="/forgot-password">
          Esqueci minha senha
        </Link>
      </p>
      <p className="mt-3 text-muted">
        Ainda não tem conta?{' '}
        <Link className="link" state={location.state as unknown} to="/register">
          Criar conta
        </Link>
      </p>
    </AuthLayout>
  );
}
