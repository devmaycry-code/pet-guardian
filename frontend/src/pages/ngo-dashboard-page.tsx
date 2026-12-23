import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { FormField } from '../components/ui/form-field';
import { LoadingState } from '../components/ui/empty-state';
import { Notice } from '../components/ui/notice';
import { PageHeader } from '../components/layout/page-header';
import { PetPhoto } from '../components/ui/pet-photo';
import { ProgressBar } from '../components/ui/progress-bar';
import { useAuthStore } from '../context/auth-store';
import { usePetStore } from '../context/pet-store';
import { useRequest } from '../hooks/use-request';
import { petsService } from '../services/pets-service';
import {
  dashboardService,
  type DashboardTimelineType,
} from '../services/dashboard-service';
import { apiErrorMessage } from '../api/http';
import { formatCurrency } from '../utils/format';
import { sexLabels, speciesLabels } from '../data/labels';
import type { Pet, PetSpecies } from '../types/domain';

type Task = 'update' | 'need' | 'pet';

const count = (total: number, one: string, many: string) =>
  `${total} ${total === 1 ? one : many}`;

const tasks: [Task, string][] = [
  ['update', 'Contar novidade'],
  ['need', 'Pedir ajuda'],
  ['pet', 'Cadastrar pet'],
];

const loadManagedPets = () => petsService.managed();

export function NgoDashboardPage() {
  const managed = useRequest(loadManagedPets);
  const currentUser = useAuthStore((state) => state.currentUser);
  const { organizations, pets, needs } = usePetStore();
  const organization = organizations.find(
    (entry) => entry.id === currentUser?.organizationId,
  );
  // Organization and home IDs come from different tables and may be equal.
  const temporaryHomeId = currentUser?.organizationId
    ? undefined
    : currentUser?.temporaryHomeId;
  const ownerName = organization?.name ?? 'Seu lar temporário';
  const organizationPets = pets.filter((entry) =>
    temporaryHomeId
      ? entry.temporaryHomeId === temporaryHomeId
      : organization !== undefined && entry.organizationId === organization.id,
  );
  const organizationNeeds = needs.filter((entry) =>
    organizationPets.some((pet) => pet.id === entry.petId),
  );

  const totalRaised = organizationNeeds.reduce(
    (sum, need) => sum + need.collectedAmount,
    0,
  );

  const [petName, setPetName] = useState('');
  const [petSpecies, setPetSpecies] = useState<PetSpecies>('dog');
  const [petSpeciesName, setPetSpeciesName] = useState('');
  const [petWild, setPetWild] = useState(false);
  const [petSex, setPetSex] = useState<Pet['sex']>('female');
  const [petAge, setPetAge] = useState('');
  const [petSize, setPetSize] = useState<'small' | 'medium' | 'large'>(
    'medium',
  );
  const [petCity, setPetCity] = useState(currentUser?.city ?? '');
  const [petState, setPetState] = useState(currentUser?.state ?? '');
  const [petSummary, setPetSummary] = useState('');
  const [petStory, setPetStory] = useState('');
  const [petAvatarFile, setPetAvatarFile] = useState<File | null>(null);
  const petAvatarInputRef = useRef<HTMLInputElement>(null);

  const [needPetId, setNeedPetId] = useState('');
  const [needTitle, setNeedTitle] = useState('');
  const [needDescription, setNeedDescription] = useState('');
  const [needAmount, setNeedAmount] = useState('');

  const [timelinePetId, setTimelinePetId] = useState('');
  const [timelineType, setTimelineType] =
    useState<DashboardTimelineType>('UPDATE');
  const [timelineTitle, setTimelineTitle] = useState('');
  const [timelineContent, setTimelineContent] = useState('');

  const selectedNeedPetId = needPetId || (organizationPets[0]?.id ?? '');
  const selectedTimelinePetId =
    timelinePetId || (organizationPets[0]?.id ?? '');

  const [selectedTask, setTask] = useState<Task>('update');
  // Without pets, the only possible task is adding the first one.
  const task = organizationPets.length ? selectedTask : 'pet';
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  if (!currentUser) {
    return <Navigate replace to="/login" />;
  }

  const petOwner = organization
    ? { organizationId: organization.id }
    : temporaryHomeId
      ? { temporaryHomeId }
      : null;

  if (!petOwner) {
    return <Navigate replace to="/" />;
  }

  // With a partial list, the pet selected in the forms could change by itself.
  if (managed.loading) {
    return (
      <div className="page">
        <LoadingState label="Carregando seus pets" />
      </div>
    );
  }

  const submit = async (
    event: FormEvent<HTMLFormElement>,
    action: () => Promise<unknown>,
    success: string,
  ) => {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      await action();
      setFeedback({ tone: 'success', text: success });
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: apiErrorMessage(
          error,
          'Não foi possível publicar agora. Seus dados continuam aqui.',
        ),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const namedSpecies = petSpecies !== 'dog' && petSpecies !== 'cat';
  // The API enforces this rule; here it only explains it before submitting.
  const canRegisterWild =
    organization !== undefined && currentUser.responsibleVerified === true;

  const createPet = async () => {
    await dashboardService.createPet({
      name: petName,
      species: petSpecies,
      speciesName: namedSpecies ? petSpeciesName.trim() : undefined,
      wild: namedSpecies && canRegisterWild && petWild,
      sex: petSex,
      age: petAge,
      size: petSize,
      city: petCity,
      state: petState,
      summary: petSummary,
      story: petStory,
      ...petOwner,
      avatarFile: petAvatarFile,
    });

    setPetName('');
    setPetSpeciesName('');
    setPetWild(false);
    setPetAge('');
    setPetSummary('');
    setPetStory('');
    setPetAvatarFile(null);
    if (petAvatarInputRef.current) {
      petAvatarInputRef.current.value = '';
    }
  };

  const createNeed = async () => {
    await dashboardService.addNeed({
      petId: selectedNeedPetId,
      title: needTitle,
      description: needDescription,
      estimatedAmount: Number(needAmount),
    });

    setNeedTitle('');
    setNeedDescription('');
    setNeedAmount('');
  };

  const createTimelinePost = async () => {
    await dashboardService.addTimelinePost({
      petId: selectedTimelinePetId,
      type: timelineType,
      title: timelineTitle,
      content: timelineContent,
    });

    setTimelineTitle('');
    setTimelineContent('');
  };

  const petOptions = organizationPets.map((pet) => (
    <option key={pet.id} value={pet.id}>
      {pet.name}
    </option>
  ));

  const submitButton = (label: string): ReactNode => (
    <button
      className="btn btn-act w-full sm:w-auto"
      disabled={submitting}
      type="submit"
    >
      {submitting ? 'Publicando...' : label}
    </button>
  );

  return (
    <div className="page">
      <PageHeader title={ownerName}>
        <p className="text-muted">
          {[
            count(organizationPets.length, 'pet', 'pets'),
            count(organizationNeeds.length, 'necessidade', 'necessidades'),
          ].join(' · ')}
        </p>
      </PageHeader>

      {currentUser.responsibleVerified === false ? (
        <div className="mb-6">
          <Notice tone="warning">
            Perfil em verificação. Você já pode cadastrar pets; doações e apoios
            são liberados depois da análise da equipe.
          </Notice>
        </div>
      ) : null}

      {managed.failed ? (
        <div className="mb-6">
          <Notice tone="error">
            Não foi possível carregar todos os seus pets. Atualize a página para
            tentar de novo.
          </Notice>
        </div>
      ) : null}

      <div className="grid items-start gap-10 lg:grid-cols-[1.25fr_1fr]">
        <section className="panel">
          <h2 className="text-2xl">
            {organizationPets.length
              ? 'O que você quer publicar?'
              : 'Cadastre seu primeiro pet'}
          </h2>
          {organizationPets.length ? (
            <div
              aria-label="Tipo de publicação"
              className="mt-4 grid grid-cols-3 gap-2"
              role="group"
            >
              {tasks.map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={task === value}
                  className="btn btn-quiet px-1.5 leading-tight aria-pressed:border-care aria-pressed:bg-care aria-pressed:text-white"
                  onClick={() => {
                    setTask(value);
                    setFeedback(null);
                  }}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          {feedback ? (
            <div className="mt-5">
              <Notice tone={feedback.tone}>{feedback.text}</Notice>
            </div>
          ) : null}

          {task === 'update' ? (
            <form
              className="mt-6 space-y-5"
              onSubmit={(event) => {
                void submit(
                  event,
                  createTimelinePost,
                  'Novidade publicada na jornada do pet.',
                );
              }}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Pet">
                  <select
                    className="field"
                    value={selectedTimelinePetId}
                    onChange={(event) => setTimelinePetId(event.target.value)}
                  >
                    {petOptions}
                  </select>
                </FormField>
                <FormField label="O que aconteceu">
                  <select
                    className="field"
                    value={timelineType}
                    onChange={(event) =>
                      setTimelineType(
                        event.target.value as DashboardTimelineType,
                      )
                    }
                  >
                    <option value="UPDATE">Novidade do dia a dia</option>
                    <option value="milestone">Conquista</option>
                    <option value="vaccine">Vacina</option>
                    <option value="treatment_completed">
                      Fim de tratamento
                    </option>
                  </select>
                </FormField>
              </div>
              <FormField label="Título">
                <input
                  className="field"
                  value={timelineTitle}
                  onChange={(event) => setTimelineTitle(event.target.value)}
                  required
                />
              </FormField>
              <FormField
                hint="Vacinas e fins de tratamento também geram uma cartinha para quem segue."
                label="Conte como foi"
              >
                <textarea
                  className="field min-h-36"
                  value={timelineContent}
                  onChange={(event) => setTimelineContent(event.target.value)}
                  required
                />
              </FormField>
              {submitButton('Publicar novidade')}
            </form>
          ) : task === 'need' ? (
            <form
              className="mt-6 space-y-5"
              onSubmit={(event) => {
                void submit(
                  event,
                  createNeed,
                  'Pedido publicado no perfil do pet.',
                );
              }}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Pet">
                  <select
                    className="field"
                    value={selectedNeedPetId}
                    onChange={(event) => setNeedPetId(event.target.value)}
                  >
                    {petOptions}
                  </select>
                </FormField>
                <FormField label="Valor necessário (R$)">
                  <input
                    className="field"
                    inputMode="decimal"
                    min="1"
                    step="0.01"
                    type="number"
                    value={needAmount}
                    onChange={(event) => setNeedAmount(event.target.value)}
                    required
                  />
                </FormField>
              </div>
              <FormField label="Do que ele precisa">
                <input
                  className="field"
                  value={needTitle}
                  onChange={(event) => setNeedTitle(event.target.value)}
                  required
                />
              </FormField>
              <FormField
                hint="Diga o que será pago. Depois, publique a despesa para quem ajudou."
                label="Detalhes"
              >
                <textarea
                  className="field min-h-28"
                  value={needDescription}
                  onChange={(event) => setNeedDescription(event.target.value)}
                  required
                />
              </FormField>
              {submitButton('Publicar pedido')}
            </form>
          ) : (
            <form
              className="mt-6 space-y-5"
              onSubmit={(event) => {
                void submit(
                  event,
                  createPet,
                  'Pet cadastrado. O perfil dele já está no ar.',
                );
              }}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Nome">
                  <input
                    className="field"
                    value={petName}
                    onChange={(event) => setPetName(event.target.value)}
                    required
                  />
                </FormField>
                <FormField hint="Exemplo: 2 anos" label="Idade aproximada">
                  <input
                    className="field"
                    maxLength={60}
                    value={petAge}
                    onChange={(event) => setPetAge(event.target.value)}
                    required
                  />
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                <FormField label="Animal">
                  <select
                    className="field"
                    value={petSpecies}
                    onChange={(event) =>
                      setPetSpecies(event.target.value as PetSpecies)
                    }
                  >
                    {Object.entries(speciesLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Sexo">
                  <select
                    className="field"
                    value={petSex}
                    onChange={(event) =>
                      setPetSex(event.target.value as typeof petSex)
                    }
                  >
                    {Object.entries(sexLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Porte">
                  <select
                    className="field"
                    value={petSize}
                    onChange={(event) =>
                      setPetSize(event.target.value as typeof petSize)
                    }
                  >
                    <option value="small">Pequeno</option>
                    <option value="medium">Médio</option>
                    <option value="large">Grande</option>
                  </select>
                </FormField>
              </div>
              {namedSpecies ? (
                <>
                  <FormField
                    hint={
                      petSpecies === 'other'
                        ? 'Exemplo: furão'
                        : 'Se souber, conte qual é. Exemplo: calopsita, hamster, jabuti'
                    }
                    label="Qual animal?"
                  >
                    <input
                      className="field"
                      maxLength={60}
                      value={petSpeciesName}
                      onChange={(event) =>
                        setPetSpeciesName(event.target.value)
                      }
                      required={petSpecies === 'other'}
                    />
                  </FormField>
                  <label className="flex items-start gap-3">
                    <input
                      checked={canRegisterWild && petWild}
                      className="mt-1 size-5 shrink-0 accent-care"
                      disabled={!canRegisterWild}
                      type="checkbox"
                      onChange={(event) => setPetWild(event.target.checked)}
                    />
                    <span>
                      <span className="block font-semibold">
                        É um animal silvestre
                      </span>
                      <span className="block text-sm text-muted">
                        {canRegisterWild
                          ? 'Papagaio, jabuti e macaco, por exemplo. Cuidar deles exige autorização do órgão ambiental.'
                          : 'Só ONGs verificadas podem cadastrar animais silvestres, como papagaio, jabuti e macaco.'}
                      </span>
                    </span>
                  </label>
                </>
              ) : null}
              <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
                <FormField label="Cidade">
                  <input
                    className="field"
                    value={petCity}
                    onChange={(event) => setPetCity(event.target.value)}
                    required
                  />
                </FormField>
                <FormField label="Estado (sigla)">
                  <input
                    className="field"
                    maxLength={2}
                    minLength={2}
                    value={petState}
                    onChange={(event) =>
                      setPetState(event.target.value.toUpperCase())
                    }
                    required
                  />
                </FormField>
              </div>
              <FormField
                hint="Uma ou duas frases. Aparece na lista de pets."
                label="Resumo"
              >
                <textarea
                  className="field min-h-20"
                  value={petSummary}
                  onChange={(event) => setPetSummary(event.target.value)}
                  required
                />
              </FormField>
              <FormField label="História">
                <textarea
                  className="field min-h-36"
                  value={petStory}
                  onChange={(event) => setPetStory(event.target.value)}
                  required
                />
              </FormField>
              <FormField
                hint="Até 5 MB. Uma foto nítida do rosto funciona melhor."
                label="Foto"
              >
                <input
                  ref={petAvatarInputRef}
                  accept="image/*"
                  className="field file:mr-3 file:rounded-lg file:border-0 file:bg-care-soft file:px-3 file:py-1 file:font-semibold file:text-care-deep"
                  type="file"
                  onChange={(event) =>
                    setPetAvatarFile(event.target.files?.[0] ?? null)
                  }
                />
              </FormField>
              {submitButton('Cadastrar pet')}
            </form>
          )}
        </section>

        <div className="space-y-10">
          <section>
            <h2 className="mb-4 text-2xl">Pets sob cuidado</h2>
            {organizationPets.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {organizationPets.map((pet) => (
                  <li key={pet.id} className="flex items-center gap-4 py-3">
                    <PetPhoto
                      className="size-14 shrink-0 rounded-xl"
                      pet={pet}
                    />
                    <div className="min-w-0">
                      <Link
                        className="link font-display text-lg"
                        to={`/pets/${pet.slug}`}
                      >
                        {pet.name}
                      </Link>
                      <p className="text-sm text-muted">
                        {count(pet.sponsorCount, 'Pawdrinho', 'Pawdrinhos')} ·{' '}
                        {count(pet.followerCount, 'seguidor', 'seguidores')}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">
                Os pets que você cadastrar aparecem aqui.
              </p>
            )}
          </section>

          {organizationNeeds.length ? (
            <section>
              <h2 className="text-2xl">Pedidos de ajuda</h2>
              <p className="mt-1 mb-4 text-muted tabular-nums">
                {formatCurrency(totalRaised)} arrecadados no total
              </p>
              <ul className="space-y-5">
                {organizationNeeds.slice(0, 6).map((need) => (
                  <li key={need.id}>
                    <div className="mb-1.5 flex flex-wrap justify-between gap-x-4">
                      <span className="font-semibold">{need.title}</span>
                      <span className="text-sm text-muted tabular-nums">
                        {formatCurrency(need.collectedAmount)} de{' '}
                        {formatCurrency(need.estimatedAmount)}
                      </span>
                    </div>
                    <ProgressBar
                      label={`Arrecadado para ${need.title}`}
                      total={need.estimatedAmount}
                      value={need.collectedAmount}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
