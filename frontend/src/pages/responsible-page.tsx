import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  FormError,
  FormField,
  fieldClassName,
  textareaClassName,
} from '../components/form-field';
import { useAuthStore } from '../features/auth/auth-store';
import { apiErrorMessage } from '../services/http';
import { responsibleService } from '../services/responsible-service';
import { homePathFor, needsResponsibleProfile } from '../utils/access';

export function ResponsiblePage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.currentUser);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [phone, setPhone] = useState('');
  const [capacity, setCapacity] = useState('1');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!needsResponsibleProfile(currentUser)) {
    return <Navigate replace to={currentUser ? homePathFor(currentUser) : '/login'} />;
  }

  const isOrganization = currentUser?.role === 'ngo_manager';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (isOrganization) {
        await responsibleService.createOrganization({ name, description, cnpj, phone, city, state });
      } else {
        await responsibleService.createTemporaryHome({
          description,
          capacity: Number(capacity),
          city,
          state,
        });
      }
      void navigate('/ngo/dashboard');
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Nao foi possivel salvar o perfil agora.'));
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 md:py-16">
      <form
        className="space-y-4 rounded-[2.5rem] bg-white p-6 shadow-[0_22px_55px_rgba(117,97,70,0.1)] md:p-8"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <h1 className="font-display text-4xl text-brand-ink">
          {isOrganization ? 'Dados da ONG' : 'Dados do lar temporario'}
        </h1>
        <p className="text-sm leading-6 text-brand-muted">
          Depois de salvar, voce ja pode cadastrar pets. Doacoes e apoios ficam liberados quando a
          equipe verificar este perfil.
        </p>
        {isOrganization ? (
          <FormField label="Nome da ONG">
            <input
              className={fieldClassName}
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </FormField>
        ) : null}
        <FormField label="Descricao do trabalho">
          <textarea
            className={textareaClassName}
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
          />
        </FormField>
        {isOrganization ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="CNPJ (opcional)">
              <input
                className={fieldClassName}
                inputMode="numeric"
                value={cnpj}
                onChange={(event) => setCnpj(event.target.value)}
              />
            </FormField>
            <FormField label="Telefone (opcional)">
              <input
                className={fieldClassName}
                maxLength={30}
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </FormField>
          </div>
        ) : (
          <FormField label="Quantos pets voce consegue acolher">
            <input
              className={fieldClassName}
              max="100"
              min="1"
              type="number"
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              required
            />
          </FormField>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Cidade">
            <input
              className={fieldClassName}
              maxLength={120}
              value={city}
              onChange={(event) => setCity(event.target.value)}
              required
            />
          </FormField>
          <FormField label="Estado (sigla)">
            <input
              className={fieldClassName}
              maxLength={2}
              minLength={2}
              value={state}
              onChange={(event) => setState(event.target.value.toUpperCase())}
              required
            />
          </FormField>
        </div>
        <FormError message={error} />
        <button
          className="rounded-full bg-brand-orange px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-orange-strong disabled:opacity-60"
          disabled={submitting}
          type="submit"
        >
          {submitting ? 'Salvando...' : 'Salvar perfil'}
        </button>
      </form>
    </div>
  );
}
