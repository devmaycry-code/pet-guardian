import { useState } from 'react';
import { helpLabels } from '../../data/labels';
import { helpService } from '../../services/help-service';
import type { HelpType } from '../../types/domain';
import { FormField } from '../ui/form-field';
import { Notice } from '../ui/notice';
import { PetSelect, SubmitButton } from './fields';
import type { PetFormProps } from './form-props';

/** Help that does not involve money: food, transport, a lost pet... */
export function HelpForm(props: PetFormProps) {
  const { pet } = props;
  const [type, setType] = useState<HelpType>('FOOD');
  const [description, setDescription] = useState('');

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={(event) => {
        void props.submit(
          event,
          () => helpService.open(pet, { type, description }),
          'Pedido publicado. Quem quiser ajudar fala com você por e-mail.',
        );
      }}
    >
      <PetSelect {...props} />
      {pet.help ? (
        <Notice tone="warning">
          {pet.name} já tem um pedido aberto. Encerre o atual na lista de pets
          para abrir outro.
        </Notice>
      ) : (
        <>
          <FormField label="O que está acontecendo">
            <select
              className="field"
              value={type}
              onChange={(event) => setType(event.target.value as HelpType)}
            >
              {Object.entries(helpLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </FormField>
          <FormField
            hint="Não coloque telefone, endereço nem chave Pix. O texto fica público e o pedido não aceita dinheiro."
            label="Conte o que ele precisa"
          >
            <textarea
              className="field min-h-28"
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
            />
          </FormField>
          <SubmitButton label="Publicar pedido" submitting={props.submitting} />
        </>
      )}
    </form>
  );
}
