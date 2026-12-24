import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { useAuthStore } from '../context/auth-store';
import { useRequest } from '../hooks/use-request';
import { authService } from '../services/auth-service';
import { homePathFor } from '../utils/access';

/** Opened from the link of the confirmation e-mail, possibly on another device. */
export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const user = useAuthStore((state) => state.currentUser);
  const { loading, data: outcome } = useRequest(
    useCallback(() => authService.confirmEmail(params), [params]),
  );

  const enter = (
    <Link className="btn btn-act" to={user ? homePathFor(user) : '/login'}>
      {user ? 'Continuar' : 'Entrar'}
    </Link>
  );

  return (
    <div className="page">
      <title>Confirmar e-mail | PetGuardian</title>
      {loading ? (
        <LoadingState label="Confirmando seu e-mail" />
      ) : outcome === 'confirmed' ? (
        <EmptyState
          description="Agora você pode cadastrar pets, publicar novidades e pedir ou oferecer ajuda."
          title="E-mail confirmado"
        >
          {enter}
        </EmptyState>
      ) : outcome === 'changed' ? (
        <EmptyState
          description="A partir de agora, entre com o novo endereço. Os avisos também chegam nele."
          title="E-mail alterado"
        >
          {enter}
        </EmptyState>
      ) : outcome === 'invalid' ? (
        <EmptyState
          description={
            params.has('address')
              ? 'Peça a troca de novo em Minha conta.'
              : 'Entre na sua conta e toque em Reenviar, no topo da página, para receber outro.'
          }
          title="Este link venceu ou não é válido"
        >
          {enter}
        </EmptyState>
      ) : (
        <EmptyState
          description="Verifique sua conexão e atualize a página."
          title="Não foi possível confirmar agora"
        />
      )}
    </div>
  );
}
