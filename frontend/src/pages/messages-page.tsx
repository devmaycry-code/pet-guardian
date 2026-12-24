import { Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/page-header';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { LoadMore } from '../components/ui/load-more';
import { LoginPrompt } from '../components/ui/login-prompt';
import { useAuthStore } from '../context/auth-store';
import { usePagedList } from '../hooks/use-paged-list';
import { conversationsService } from '../services/conversations-service';
import type { ConversationSummary } from '../types/domain';
import { formatDateTime } from '../utils/format';

function ConversationItem({ item }: { item: ConversationSummary }) {
  return (
    <li
      className={`rounded-2xl border p-4 ${item.unread ? 'border-care bg-care-soft' : 'border-line bg-card'}`}
    >
      <Link
        className="link text-lg font-semibold wrap-anywhere"
        to={`/messages/${item.id}`}
      >
        {item.with}, sobre {item.pet.name}
      </Link>
      {item.lastMessage ? (
        <>
          <p className="mt-1 wrap-anywhere">
            {item.lastMessage.mine ? 'Você: ' : null}
            {item.lastMessage.excerpt}
          </p>
          <p className="mt-1 text-sm text-muted">
            {item.unread ? <strong>Nova · </strong> : null}
            {formatDateTime(item.lastMessage.createdAt)}
          </p>
        </>
      ) : null}
    </li>
  );
}

const load = (page: number) => conversationsService.list(page);

function ConversationList() {
  const list = usePagedList(load);

  if (list.loading) {
    return <LoadingState label="Carregando as conversas" />;
  }

  if (list.failed) {
    return (
      <EmptyState
        description="Verifique sua conexão e tente de novo."
        title="Não foi possível carregar as conversas"
      />
    );
  }

  if (!list.items.length) {
    return (
      <EmptyState
        description="Uma conversa começa quando alguém oferece ajuda a um pet."
        title="Nenhuma conversa por enquanto"
      >
        <Link className="btn btn-act" to="/pets?help=1">
          Ver pets que precisam de ajuda
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
      <ul className="space-y-3">
        {list.items.map((item) => (
          <ConversationItem key={item.id} item={item} />
        ))}
      </ul>
      <LoadMore label="Ver conversas anteriores" list={list} />
    </>
  );
}

export function MessagesPage() {
  const signedIn = useAuthStore((state) => state.currentUser !== null);

  return (
    <div className="page max-w-4xl">
      <PageHeader
        description="Combine a ajuda com quem ofereceu ou com quem cuida do pet."
        title="Conversas"
      />
      {signedIn ? (
        <ConversationList />
      ) : (
        <LoginPrompt
          description="Só quem participa vê as mensagens."
          title="Entre para ver suas conversas"
        />
      )}
    </div>
  );
}
