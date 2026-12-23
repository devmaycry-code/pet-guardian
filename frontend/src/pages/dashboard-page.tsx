import { useRef, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { apiErrorMessage } from '../api/http';
import type {
  DashboardFormProps,
  PetFormProps,
} from '../components/dashboard/form-props';
import { HelpForm } from '../components/dashboard/help-form';
import { ManagedPets } from '../components/dashboard/managed-pets';
import { NeedForm } from '../components/dashboard/need-form';
import { PetForm } from '../components/dashboard/pet-form';
import { UpdateForm } from '../components/dashboard/update-form';
import { PageHeader } from '../components/layout/page-header';
import { LoadingState } from '../components/ui/empty-state';
import { Notice } from '../components/ui/notice';
import { ProgressBar } from '../components/ui/progress-bar';
import { VerifyEmailNotice } from '../components/ui/verify-email-notice';
import { useAuthStore } from '../context/auth-store';
import { usePetStore } from '../context/pet-store';
import { usePaymentsEnabled } from '../context/runtime-store';
import { useRequest } from '../hooks/use-request';
import type { PetOwner } from '../services/dashboard-service';
import { petsService } from '../services/pets-service';
import type { User } from '../types/domain';
import { managesPet } from '../utils/access';
import { count, formatCurrency } from '../utils/format';

type Task = 'update' | 'help' | 'need' | 'pet';

const tasks: [Task, string][] = [
  ['update', 'Contar novidade'],
  ['help', 'Pedir ajuda'],
  ['need', 'Arrecadar'],
  ['pet', 'Cadastrar pet'],
];

const loadManagedPets = () => petsService.managed();

const ownerFor = (user: User): PetOwner | null => {
  if (user.role === 'pawdrinho') {
    return {};
  }
  if (user.organizationId) {
    return { organizationId: user.organizationId };
  }
  return user.temporaryHomeId
    ? { temporaryHomeId: user.temporaryHomeId }
    : null;
};

/** Dashboard of whoever takes care of pets: organization, temporary home or tutor. */
export function DashboardPage() {
  const paymentsEnabled = usePaymentsEnabled();
  const managed = useRequest(loadManagedPets);
  const currentUser = useAuthStore((state) => state.currentUser);
  const { organizations, pets, needs } = usePetStore();
  const [selectedTask, setTask] = useState<Task>('update');
  const [selectedPetId, setSelectedPetId] = useState('');
  const [editingPetId, setEditingPetId] = useState<string | null>(null);
  // Changing it starts the forms over.
  const [version, setVersion] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  if (!currentUser) {
    return <Navigate replace to="/login" />;
  }

  const owner = ownerFor(currentUser);

  if (!owner) {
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

  const isTutor = currentUser.role === 'pawdrinho';
  const emailPending = currentUser.emailVerified === false;
  const raisesMoney = paymentsEnabled && !isTutor;
  const myPets = pets.filter((pet) => managesPet(currentUser, pet));
  const myNeeds = raisesMoney
    ? needs.filter((need) => myPets.some((pet) => pet.id === need.petId))
    : [];
  const totalRaised = myNeeds.reduce(
    (sum, need) => sum + need.collectedAmount,
    0,
  );
  const title = isTutor
    ? 'Meus pets'
    : (organizations.find((entry) => entry.id === currentUser.organizationId)
        ?.name ?? 'Seu lar temporário');

  const pet = myPets.find((entry) => entry.id === selectedPetId) ?? myPets[0];
  const editingPet = myPets.find((entry) => entry.id === editingPetId);
  // Without pets, the only possible task is adding the first one.
  const task = pet ? selectedTask : 'pet';

  const openTask = (nextTask: Task, petId: string | null = null) => {
    setTask(nextTask);
    setEditingPetId(petId);
    setFeedback(null);
  };

  const submit: DashboardFormProps['submit'] = async (
    event: FormEvent,
    action,
    success,
  ) => {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      await action();
      setFeedback({ tone: 'success', text: success });
      setEditingPetId(null);
      setVersion((current) => current + 1);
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

  const form = () => {
    if (task === 'pet' || !pet) {
      return (
        <PetForm
          key={`${editingPet?.id ?? 'new'}-${version}`}
          owner={owner}
          pet={editingPet}
          submit={submit}
          submitting={submitting}
          user={currentUser}
        />
      );
    }

    const props: PetFormProps = {
      pets: myPets,
      pet,
      onPetChange: setSelectedPetId,
      submitting,
      submit,
    };

    if (task === 'help') {
      return <HelpForm key={version} {...props} />;
    }
    return task === 'need' ? (
      <NeedForm key={version} {...props} />
    ) : (
      <UpdateForm key={version} {...props} />
    );
  };

  return (
    <div className="page">
      <PageHeader title={title}>
        <p className="text-muted">
          {[
            count(myPets.length, 'pet', 'pets'),
            ...(raisesMoney
              ? [count(myNeeds.length, 'necessidade', 'necessidades')]
              : []),
          ].join(' · ')}
        </p>
      </PageHeader>

      {currentUser.responsibleVerified === false ? (
        <div className="mb-6">
          <Notice tone="warning">
            Perfil em verificação. Você já pode cadastrar pets; o selo de
            verificado aparece depois da análise da equipe.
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
        <section className="panel min-w-0">
          <h2 ref={headingRef} className="scroll-mt-6 text-2xl" tabIndex={-1}>
            {editingPet
              ? `Editar ${editingPet.name}`
              : pet
                ? 'O que você quer publicar?'
                : 'Cadastre seu primeiro pet'}
          </h2>
          {pet && !emailPending ? (
            <div
              aria-label="Tipo de publicação"
              className={`mt-4 grid gap-2 ${raisesMoney ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}
              role="group"
            >
              {tasks
                .filter(([value]) => raisesMoney || value !== 'need')
                .map(([value, label]) => (
                  <button
                    key={value}
                    aria-pressed={task === value && !editingPet}
                    className="btn btn-quiet px-1.5 leading-tight aria-pressed:border-care aria-pressed:bg-care aria-pressed:text-white"
                    onClick={() => openTask(value)}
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

          {emailPending ? (
            <div className="mt-5">
              <VerifyEmailNotice />
            </div>
          ) : (
            form()
          )}
        </section>

        <div className="min-w-0 space-y-10">
          <ManagedPets
            pets={myPets}
            title={isTutor ? 'Seus pets' : 'Pets sob cuidado'}
            onEdit={(target) => {
              openTask('pet', target.id);
              headingRef.current?.scrollIntoView?.();
              headingRef.current?.focus({ preventScroll: true });
            }}
          />

          {myNeeds.length ? (
            <section>
              <h2 className="text-2xl">Arrecadações</h2>
              <p className="mt-1 mb-4 text-muted tabular-nums">
                {formatCurrency(totalRaised)} arrecadados no total
              </p>
              <ul className="space-y-5">
                {myNeeds.slice(0, 6).map((need) => (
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
