import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { FormError, FormField } from '../components/ui/form-field';
import { VerifyEmailNotice } from '../components/ui/verify-email-notice';
import { PageHeader } from '../components/layout/page-header';
import { useAuthStore } from '../context/auth-store';
import { apiErrorMessage } from '../api/http';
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
    return (
      <Navigate
        replace
        to={currentUser ? homePathFor(currentUser) : '/login'}
      />
    );
  }

  const isOrganization = currentUser?.role === 'ngo_manager';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (isOrganization) {
        await responsibleService.createOrganization({
          name,
          description,
          cnpj,
          phone,
          city,
          state,
        });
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
      setError(
        apiErrorMessage(
          requestError,
          'Não foi possível salvar o perfil agora.',
        ),
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="page max-w-2xl">
      <PageHeader
        description="Depois de salvar, você já pode cadastrar pets. O selo de verificado aparece quando a equipe conferir este perfil."
        title={isOrganization ? 'Dados da ONG' : 'Dados do lar temporário'}
      />
      {currentUser?.emailVerified === false ? (
        <VerifyEmailNotice />
      ) : (
        <form
          className="panel space-y-5"
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
        >
          {isOrganization ? (
            <FormField label="Nome da ONG">
              <input
                className="field"
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </FormField>
          ) : null}
          <FormField label="Conte como é o trabalho de vocês">
            <textarea
              className="field min-h-32"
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
                  className="field"
                  inputMode="numeric"
                  value={cnpj}
                  onChange={(event) => setCnpj(event.target.value)}
                />
              </FormField>
              <FormField label="Telefone (opcional)">
                <input
                  className="field"
                  maxLength={30}
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </FormField>
            </div>
          ) : (
            <FormField label="Quantos pets você consegue acolher">
              <input
                className="field"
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
          <FormError message={error} />
          <button className="btn btn-act" disabled={submitting} type="submit">
            {submitting ? 'Salvando...' : 'Salvar perfil'}
          </button>
        </form>
      )}
    </div>
  );
}
