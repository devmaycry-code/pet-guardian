import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/empty-state';

export function NotFoundPage() {
  return (
    <div className="page">
      <title>Página não encontrada | PetGuardian</title>
      <EmptyState
        description="O endereço pode estar errado ou a página saiu do ar."
        title="Não encontramos esta página"
      >
        <Link className="btn btn-act" to="/pets">
          Conhecer os pets
        </Link>
        <Link className="btn btn-quiet" to="/">
          Ir para o início
        </Link>
      </EmptyState>
    </div>
  );
}
