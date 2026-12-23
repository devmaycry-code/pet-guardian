import { Link, useLocation } from 'react-router-dom';
import { EmptyState } from './empty-state';

/** Asks for login and keeps the current page to return to it afterwards. */
export function LoginPrompt({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { pathname, search } = useLocation();
  const state = { from: pathname + search };

  return (
    <EmptyState title={title} description={description}>
      <Link className="btn btn-act" state={state} to="/login">
        Entrar
      </Link>
      <Link className="btn btn-quiet" state={state} to="/register">
        Criar conta
      </Link>
    </EmptyState>
  );
}
