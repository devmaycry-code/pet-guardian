import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { petsService } from '../services/pets-service';
import type { Pet } from '../types/domain';
import { useRequest } from './use-request';

/**
 * Pet chosen in a form, starting from the `?pet=` address of the link.
 * An unknown address leaves the choice empty: it never falls back to another pet.
 */
export function usePetChoice() {
  const slug = useSearchParams()[0].get('pet');
  const link = useRequest(
    useCallback(
      () => (slug ? petsService.show(slug) : Promise.resolve(null)),
      [slug],
    ),
  );
  const [choice, setChoice] = useState<Pet | null>();

  return {
    pet: choice === undefined ? link.data : choice,
    choose: setChoice,
    linkLoading: Boolean(slug) && link.loading && choice === undefined,
    linkMissing:
      Boolean(slug) && !link.loading && !link.data && choice === undefined,
  };
}
