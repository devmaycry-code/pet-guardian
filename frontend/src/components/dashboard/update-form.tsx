import { useState } from 'react';
import {
  dashboardService,
  type DashboardTimelineType,
} from '../../services/dashboard-service';
import { FormField } from '../ui/form-field';
import { PetSelect, SubmitButton } from './fields';
import type { PetFormProps } from './form-props';

export function UpdateForm(props: PetFormProps) {
  const [type, setType] = useState<DashboardTimelineType>('UPDATE');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [donationUrl, setDonationUrl] = useState('');

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={(event) => {
        void props.submit(
          event,
          () =>
            dashboardService.addTimelinePost({
              petId: props.pet.id,
              type,
              title,
              content,
              donationUrl,
            }),
          'Novidade publicada na jornada do pet.',
        );
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <PetSelect {...props} />
        <FormField label="O que aconteceu">
          <select
            className="field"
            value={type}
            onChange={(event) =>
              setType(event.target.value as DashboardTimelineType)
            }
          >
            <option value="UPDATE">Novidade do dia a dia</option>
            <option value="milestone">Conquista</option>
            <option value="vaccine">Vacina</option>
            <option value="treatment_completed">Fim de tratamento</option>
          </select>
        </FormField>
      </div>
      <FormField label="Título">
        <input
          className="field"
          maxLength={140}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
        />
      </FormField>
      <FormField
        hint="Vacinas e fins de tratamento também geram uma cartinha para quem segue."
        label="Conte como foi"
      >
        <textarea
          className="field min-h-36"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          required
        />
      </FormField>
      <FormField
        hint="Cole o endereço completo da campanha. Aceitamos Vakinha, Benfeitoria, Catarse, APOIA.se, Kickante e VOAA."
        label="Link da vaquinha (opcional)"
      >
        <input
          className="field"
          maxLength={500}
          placeholder="https://"
          type="url"
          value={donationUrl}
          onChange={(event) => setDonationUrl(event.target.value)}
        />
      </FormField>
      <SubmitButton label="Publicar novidade" submitting={props.submitting} />
    </form>
  );
}
