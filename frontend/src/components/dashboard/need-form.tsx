import { useState } from 'react';
import { dashboardService } from '../../services/dashboard-service';
import { FormField } from '../ui/form-field';
import { PetSelect, SubmitButton } from './fields';
import type { PetFormProps } from './form-props';

/** Need with a goal in money, for organizations and temporary homes. */
export function NeedForm(props: PetFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={(event) => {
        void props.submit(
          event,
          () =>
            dashboardService.addNeed({
              petId: props.pet.id,
              title,
              description,
              estimatedAmount: Number(amount),
            }),
          'Arrecadação publicada no perfil do pet.',
        );
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <PetSelect {...props} />
        <FormField label="Valor necessário (R$)">
          <input
            className="field"
            inputMode="decimal"
            min="1"
            step="0.01"
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
        </FormField>
      </div>
      <FormField label="Do que ele precisa">
        <input
          className="field"
          maxLength={140}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
        />
      </FormField>
      <FormField
        hint="Diga o que será pago. Depois, publique a despesa para quem ajudou."
        label="Detalhes"
      >
        <textarea
          className="field min-h-28"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          required
        />
      </FormField>
      <SubmitButton
        label="Publicar arrecadação"
        submitting={props.submitting}
      />
    </form>
  );
}
