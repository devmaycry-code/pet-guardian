import { useState } from 'react';
import { sexLabels, sizeLabels, speciesLabels } from '../../data/labels';
import {
  dashboardService,
  type PetOwner,
} from '../../services/dashboard-service';
import type { Pet, PetSpecies, User } from '../../types/domain';
import { FormField } from '../ui/form-field';
import { SubmitButton } from './fields';
import type { DashboardFormProps } from './form-props';

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));

/** Registers a pet or, with `pet`, edits it. */
export function PetForm({
  pet,
  owner,
  user,
  submitting,
  submit,
}: DashboardFormProps & { pet?: Pet; owner: PetOwner; user: User }) {
  const [name, setName] = useState(pet?.name ?? '');
  const [species, setSpecies] = useState<PetSpecies>(pet?.species ?? 'dog');
  const [speciesName, setSpeciesName] = useState(pet?.speciesName ?? '');
  const [wild, setWild] = useState(pet?.wild ?? false);
  const [sex, setSex] = useState<Pet['sex']>(pet?.sex ?? 'female');
  const [age, setAge] = useState(pet?.estimatedAge ?? '');
  const [size, setSize] = useState<Pet['size']>(pet?.size ?? 'medium');
  const [city, setCity] = useState(pet?.city ?? user.city);
  const [state, setState] = useState(pet?.state ?? user.state);
  const [summary, setSummary] = useState(pet?.summary ?? '');
  const [story, setStory] = useState(pet?.story ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  const namedSpecies = species !== 'dog' && species !== 'cat';
  // The API enforces this rule; here it only explains it before submitting.
  const canRegisterWild =
    owner.organizationId !== undefined && user.responsibleVerified === true;

  const save = () => {
    const payload = {
      name,
      species,
      speciesName: namedSpecies ? speciesName.trim() : undefined,
      wild: namedSpecies && canRegisterWild && wild,
      sex,
      age,
      size,
      city,
      state,
      summary,
      story,
      avatarFile,
    };

    return pet
      ? dashboardService.updatePet(pet, payload)
      : dashboardService.createPet({ ...payload, ...owner });
  };

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={(event) => {
        void submit(
          event,
          save,
          pet
            ? 'Alterações salvas.'
            : 'Pet cadastrado. O perfil dele já está no ar.',
        );
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Nome">
          <input
            className="field"
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </FormField>
        <FormField hint="Exemplo: 2 anos" label="Idade aproximada">
          <input
            className="field"
            maxLength={60}
            value={age}
            onChange={(event) => setAge(event.target.value)}
            required
          />
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
        <FormField label="Animal">
          <select
            className="field"
            value={species}
            onChange={(event) => setSpecies(event.target.value as PetSpecies)}
          >
            {options(speciesLabels)}
          </select>
        </FormField>
        <FormField label="Sexo">
          <select
            className="field"
            value={sex}
            onChange={(event) => setSex(event.target.value as Pet['sex'])}
          >
            {options(sexLabels)}
          </select>
        </FormField>
        <FormField label="Porte">
          <select
            className="field"
            value={size}
            onChange={(event) => setSize(event.target.value as Pet['size'])}
          >
            {options(sizeLabels)}
          </select>
        </FormField>
      </div>
      {namedSpecies ? (
        <>
          <FormField
            hint={
              species === 'other'
                ? 'Exemplo: furão'
                : 'Se souber, conte qual é. Exemplo: calopsita, hamster, jabuti'
            }
            label="Qual animal?"
          >
            <input
              className="field"
              maxLength={60}
              value={speciesName}
              onChange={(event) => setSpeciesName(event.target.value)}
              required={species === 'other'}
            />
          </FormField>
          <label className="flex items-start gap-3">
            <input
              checked={canRegisterWild && wild}
              className="mt-1 size-5 shrink-0 accent-care"
              disabled={!canRegisterWild}
              type="checkbox"
              onChange={(event) => setWild(event.target.checked)}
            />
            <span>
              <span className="block font-semibold">É um animal silvestre</span>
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
            maxLength={120}
            value={city}
            onChange={(event) => setCity(event.target.value)}
            required
          />
        </FormField>
        <FormField label="Estado (sigla)">
          <input
            className="field"
            maxLength={2}
            minLength={2}
            value={state}
            onChange={(event) => setState(event.target.value.toUpperCase())}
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
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          required
        />
      </FormField>
      <FormField label="História">
        <textarea
          className="field min-h-36"
          value={story}
          onChange={(event) => setStory(event.target.value)}
          required
        />
      </FormField>
      <FormField
        hint={
          pet
            ? 'Até 5 MB. Deixe vazio para manter a foto atual.'
            : 'Até 5 MB. Uma foto nítida do rosto funciona melhor.'
        }
        label="Foto"
      >
        <input
          accept="image/*"
          className="field file:mr-3 file:rounded-lg file:border-0 file:bg-care-soft file:px-3 file:py-1 file:font-semibold file:text-care-deep"
          type="file"
          onChange={(event) => setAvatarFile(event.target.files?.[0] ?? null)}
        />
      </FormField>
      <SubmitButton
        label={pet ? 'Salvar alterações' : 'Cadastrar pet'}
        submitting={submitting}
      />
    </form>
  );
}
