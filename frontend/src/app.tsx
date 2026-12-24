import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { Icon } from './components/ui/icons';
import { authService } from './services/auth-service';
import { pushService } from './services/push-service';
import { publicCatalogService } from './services/public-catalog-service';
import { runtimeService } from './services/runtime-service';
import { router } from './routes/router';

export function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => pushService.watchSession(), []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        // Tells whether the money endpoints exist before anything asks for them.
        await runtimeService.load();
        await publicCatalogService.sync();
        await authService.restoreSession();
        void pushService.sync();
        if (!cancelled) {
          setReady(true);
        }
      } catch {
        if (!cancelled) {
          setError(
            'Não foi possível carregar os pets agora. Verifique sua conexão e tente de novo.',
          );
          setReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-4 text-center">
        <p className="max-w-md text-lg" role="alert">
          {error}
        </p>
        <button className="btn btn-act" onClick={() => window.location.reload()} type="button">
          Tentar de novo
        </button>
      </div>
    );
  }

  if (!ready) {
    return (
      <div
        className="flex min-h-screen items-center justify-center gap-3 px-4 text-lg text-care"
        role="status"
      >
        <Icon className="size-8 animate-pulse" name="paw" />
        Carregando...
      </div>
    );
  }

  return <RouterProvider router={router} />;
}
