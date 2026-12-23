import { FormField } from '../ui/form-field';
import type { PetFormProps } from './form-props';

export function PetSelect({
  pets,
  pet,
  onPetChange,
}: Pick<PetFormProps, 'pets' | 'pet' | 'onPetChange'>) {
  return (
    <FormField label="Pet">
      <select
        className="field"
        value={pet.id}
        onChange={(event) => onPetChange(event.target.value)}
      >
        {pets.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </FormField>
  );
}

export function SubmitButton({
  label,
  submitting,
  disabled = false,
}: {
  label: string;
  submitting: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      className="btn btn-act w-full sm:w-auto"
      disabled={submitting || disabled}
      type="submit"
    >
      {submitting ? 'Salvando...' : label}
    </button>
  );
}
