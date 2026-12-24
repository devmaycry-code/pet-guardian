import { useCallback } from 'react';
import { AccountRestriction } from '../components/ui/account-restriction';
import { EmptyState } from '../components/ui/empty-state';
import { FormError } from '../components/ui/form-field';
import { Pager } from '../components/ui/pager';
import { useAddressFilters } from '../hooks/use-address-filters';
import { useAdminList } from '../hooks/use-admin-list';
import {
  adminService,
  type AdminUser,
  type AdminUserRole,
} from '../services/admin-service';
import { roleLabels } from '../utils/access';
import { count, formatDate } from '../utils/format';

const userRoleLabels: Record<AdminUserRole, string> = {
  USER: roleLabels.pawdrinho,
  ONG: roleLabels.ngo_manager,
  TEMPORARY_HOME: roleLabels.temporary_home_manager,
  VETERINARIAN: 'Veterinário',
  ADMIN: roleLabels.admin,
};

function UserCard({
  user,
  busy,
  onRestrict,
}: {
  user: AdminUser;
  busy: boolean;
  onRestrict: (restricted: boolean) => void;
}) {
  const place = [user.city, user.state].filter(Boolean).join(', ');

  return (
    <article className="space-y-3 panel">
      <div className="wrap-anywhere">
        <h2 className="text-2xl">{user.name}</h2>
        <p>
          {user.email}
          {user.email_verified ? '' : ' (não confirmado)'}
        </p>
        <p className="mt-1 text-sm text-muted">
          {[
            userRoleLabels[user.role],
            place,
            count(user.pets_count, 'pet', 'pets'),
            `Desde ${formatDate(user.created_at)}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {user.role !== 'ADMIN' || user.restricted ? (
        <AccountRestriction
          busy={busy}
          restricted={user.restricted}
          onChange={onRestrict}
        />
      ) : null}
    </article>
  );
}

export function UsersPanel() {
  const filters = useAddressFilters();
  const search = filters.get('search');
  const role = filters.get('role');
  const restricted = filters.get('restricted') === '1';
  const { loading, page, actionError, busy, run } = useAdminList(
    useCallback(
      () => adminService.users({ search, role, restricted }, filters.page),
      [search, role, restricted, filters.page],
    ),
  );

  const restrict = (user: AdminUser, next: boolean) => {
    if (
      next &&
      !window.confirm(
        `Impedir ${user.name} de comentar, oferecer ajuda e enviar mensagens? A pessoa continua entrando e cuidando dos pets.`,
      )
    ) {
      return;
    }

    void run(async () => {
      await adminService.setRestricted(user.id, next);
      // The account leaves this list, which may empty the last page.
      if (restricted) {
        filters.set('page', 1);
      }
    });
  };

  return (
    <section className="space-y-5">
      <form
        key={search}
        className="flex gap-3"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get('search');
          filters.set('search', typeof value === 'string' ? value.trim() : '');
        }}
      >
        <input
          aria-label="Nome ou e-mail"
          className="field min-w-0"
          defaultValue={search}
          maxLength={160}
          name="search"
          placeholder="Nome ou e-mail"
          type="search"
        />
        <button className="btn btn-care" type="submit">
          Buscar
        </button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2">
        <select
          aria-label="Tipo de conta"
          className="field"
          value={role}
          onChange={(event) => filters.set('role', event.target.value)}
        >
          <option value="">Todos os tipos</option>
          {Object.entries(userRoleLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Situação da conta"
          className="field"
          value={restricted ? '1' : ''}
          onChange={(event) => filters.set('restricted', event.target.value)}
        >
          <option value="">Todas as situações</option>
          <option value="1">Impedidas de comentar e conversar</option>
        </select>
      </div>
      <FormError message={actionError} />
      {loading ? (
        <EmptyState title="Carregando" description="Buscando as contas." />
      ) : !page ? (
        <EmptyState
          title="Falha ao carregar"
          description="Não foi possível buscar as contas."
        />
      ) : page.data.length === 0 ? (
        <EmptyState
          title="Nenhuma conta encontrada"
          description="Tente outro nome ou e-mail, ou tire algum filtro."
        />
      ) : (
        <>
          <p className="text-muted" role="status">
            {count(page.meta.total, 'conta', 'contas')}
          </p>
          <div className="grid gap-4">
            {page.data.map((user) => (
              <UserCard
                key={user.id}
                busy={busy}
                user={user}
                onRestrict={(next) => restrict(user, next)}
              />
            ))}
          </div>
          <Pager
            page={page}
            onChange={(number) => filters.set('page', number)}
          />
        </>
      )}
    </section>
  );
}
