import type { FormEvent } from 'react';
import type { Pet } from '../../types/domain';

export interface DashboardFormProps {
  submitting: boolean;
  /** Runs the action, shows the result and clears the form on success. */
  submit: (
    event: FormEvent,
    action: () => Promise<unknown>,
    success: string,
  ) => Promise<void>;
}

export interface PetFormProps extends DashboardFormProps {
  pets: Pet[];
  pet: Pet;
  onPetChange: (id: string) => void;
}
