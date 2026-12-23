import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/layout/auth-layout';
import { FormError, FormField } from '../components/ui/form-field';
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

  return (
    <AuthLayout title="Entrar">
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
      <p className="mt-6 text-muted">
        Ainda não tem conta?{' '}
        <Link className="link" state={location.state as unknown} to="/register">
          Criar conta
        </Link>
      </p>
    </AuthLayout>
  );
}
