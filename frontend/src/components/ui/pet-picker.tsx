import {
  useCallback,
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
} from 'react';
import { petAnimal } from '../../data/labels';
import type { usePetChoice } from '../../hooks/use-pet-choice';
import { useRequest } from '../../hooks/use-request';
import { petsService } from '../../services/pets-service';
import type { Pet } from '../../types/domain';
import { PetPhoto } from './pet-photo';

const details = (pet: Pet) => `${petAnimal(pet)} · ${pet.city}, ${pet.state}`;

/** Searches all pets by name, city or animal. */
export function PetPicker({
  pet,
  choose,
  linkLoading,
  linkMissing,
  supportable = false,
}: ReturnType<typeof usePetChoice> & { supportable?: boolean }) {
  const id = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { data, loading, failed } = useRequest(
    useCallback(
      () => petsService.list({ query, supportable }),
      [query, supportable],
    ),
  );
  const options = data?.data ?? [];
  const searching = loading || text.trim() !== query;

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const select = (option: Pet) => {
    choose(option);
    setOpen(false);
    setText('');
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setOpen(false);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(
        open && options.length
          ? (active + step + options.length) % options.length
          : 0,
      );
      setOpen(true);
    } else if (event.key === 'Enter') {
      // Enter chooses a pet; it must not submit the form without one.
      event.preventDefault();
      if (open && !searching && options[active]) {
        select(options[active]);
      }
    }
  };

  if (linkLoading) {
    return (
      <div
        aria-label="Carregando o pet"
        className="skeleton h-20"
        role="status"
      />
    );
  }

  if (pet) {
    return (
      <div>
        <p className="mb-1.5 font-semibold">Pet</p>
        <div className="flex items-center gap-4 rounded-xl border border-care bg-care-soft p-3">
          <PetPhoto className="size-14 shrink-0 rounded-lg" pet={pet} />
          <p className="min-w-0 flex-1">
            <span className="block font-display text-xl font-semibold">
              {pet.name}
            </span>
            <span className="text-sm">{details(pet)}</span>
          </p>
          <button
            className="btn btn-quiet"
            onClick={() => choose(null)}
            type="button"
          >
            Trocar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <label className="mb-1.5 block font-semibold" htmlFor={id}>
        Pet
      </label>
      {linkMissing ? (
        <p className="mb-2 text-danger" role="alert">
          Não encontramos o pet do link. Escolha na busca.
        </p>
      ) : null}
      <input
        aria-activedescendant={
          open && options[active] ? `${id}-${active}` : undefined
        }
        aria-autocomplete="list"
        aria-controls={`${id}-list`}
        aria-expanded={open}
        autoComplete="off"
        className="field"
        id={id}
        placeholder="Busque por nome, cidade ou animal"
        role="combobox"
        value={text}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={handleKeyDown}
      />
      <div
        className={`absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-line bg-card shadow-lg ${open ? '' : 'hidden'}`}
      >
        <ul aria-label="Pets encontrados" id={`${id}-list`} role="listbox">
          {options.map((option, index) => (
            <li
              key={option.id}
              ref={(element) => {
                if (open && index === active) {
                  element?.scrollIntoView?.({ block: 'nearest' });
                }
              }}
              aria-selected={index === active}
              className={`flex cursor-pointer items-center gap-3 p-3 ${index === active ? 'bg-care-soft' : ''}`}
              id={`${id}-${index}`}
              role="option"
              onClick={() => select(option)}
              // Keeps the focus on the input, so the list stays open for the click.
              onMouseDown={(event) => event.preventDefault()}
            >
              <PetPhoto className="size-10 shrink-0 rounded-lg" pet={option} />
              <span>
                <span className="block font-semibold">{option.name}</span>
                <span className="block text-sm text-muted">
                  {details(option)}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {options.length === 0 || failed ? (
          <p className="p-3 text-muted">
            {searching
              ? 'Buscando...'
              : failed
                ? 'Não foi possível buscar agora.'
                : 'Nenhum pet encontrado.'}
          </p>
        ) : null}
      </div>
    </div>
  );
}
