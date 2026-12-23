import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiErrorMessage } from '../../api/http';
import { usePaymentsEnabled } from '../../context/runtime-store';
import { helpLabels } from '../../data/labels';
import { dashboardService } from '../../services/dashboard-service';
import { helpService } from '../../services/help-service';
import type { Pet } from '../../types/domain';
import { count } from '../../utils/format';
import { FormError } from '../ui/form-field';
import { PetPhoto } from '../ui/pet-photo';

/** Pets under the user's care, with what can be done to each one. */
export function ManagedPets({
  title,
  pets,
  onEdit,
}: {
  title: string;
  pets: Pet[];
  onEdit: (pet: Pet) => void;
}) {
  const paymentsEnabled = usePaymentsEnabled();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);

    try {
      await action();
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível concluir agora.'),
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = (pet: Pet) => {
    if (
      window.confirm(
        `Excluir ${pet.name}? O perfil, as novidades e os pedidos serão apagados. Não dá para desfazer.`,
      )
    ) {
      void run(() => dashboardService.removePet(pet));
    }
  };

  return (
    <section>
      <h2 className="mb-4 text-2xl">{title}</h2>
      <FormError message={error} />
      {pets.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {pets.map((pet) => (
            <li key={pet.id} className="flex gap-4 py-4">
              <PetPhoto className="size-14 shrink-0 rounded-xl" pet={pet} />
              <div className="min-w-0 flex-1">
                <Link
                  className="link font-display text-lg"
                  to={`/pets/${pet.slug}`}
                >
                  {pet.name}
                </Link>
                <p className="text-sm text-muted">
                  {pet.tutor || !paymentsEnabled
                    ? ''
                    : `${count(pet.sponsorCount, 'Pawdrinho', 'Pawdrinhos')} · `}
                  {count(pet.followerCount, 'seguidor', 'seguidores')}
                </p>
                {pet.hidden ? (
                  <p className="mt-1 text-sm font-semibold text-danger">
                    Fora do ar por decisão da equipe
                  </p>
                ) : null}
                {pet.help ? (
                  <p className="mt-1 text-sm font-semibold text-act-strong">
                    {helpLabels[pet.help.type]}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  <button
                    aria-label={`Editar ${pet.name}`}
                    className="link min-h-11"
                    disabled={busy}
                    onClick={() => onEdit(pet)}
                    type="button"
                  >
                    Editar
                  </button>
                  {pet.help ? (
                    <button
                      aria-label={`Encerrar o pedido de ${pet.name}`}
                      className="link min-h-11"
                      disabled={busy}
                      onClick={() => {
                        void run(() => helpService.close(pet));
                      }}
                      type="button"
                    >
                      Encerrar pedido
                    </button>
                  ) : null}
                  {pet.tutor ? (
                    <button
                      aria-label={`Excluir ${pet.name}`}
                      className="link min-h-11 text-danger"
                      disabled={busy}
                      onClick={() => remove(pet)}
                      type="button"
                    >
                      Excluir
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">Os pets que você cadastrar aparecem aqui.</p>
      )}
    </section>
  );
}
