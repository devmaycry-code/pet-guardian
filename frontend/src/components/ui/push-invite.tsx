import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePush } from '../../hooks/use-push';
import { FormError } from './form-field';
import { Notice } from './notice';

const DISMISSED_KEY = 'petguardian-push-invite';

/** Offers the notifications where an answer is expected. Dismissed once, it does not come back. */
export function PushInvite() {
  const { state, busy, error, enable } = usePush();
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISSED_KEY) !== null,
  );
  const [accepted, setAccepted] = useState(false);

  if (accepted && state === 'on') {
    return <Notice tone="success">Pronto. Avisaremos neste aparelho.</Notice>;
  }

  if (dismissed || (state !== 'off' && state !== 'install')) {
    return null;
  }

  return (
    <section
      aria-label="Avisos com o site fechado"
      className="rounded-2xl border border-line bg-card p-4"
    >
      <p className="font-semibold">
        Quer receber um aviso quando responderem, mesmo com o site fechado?
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {state === 'install' ? (
          <Link className="btn btn-act" to="/account#notifications">
            Ver como ativar
          </Link>
        ) : (
          <button
            className="btn btn-act"
            disabled={busy}
            onClick={() => {
              setAccepted(true);
              void enable();
            }}
            type="button"
          >
            {busy ? 'Ativando...' : 'Ativar avisos'}
          </button>
        )}
        <button
          className="btn btn-quiet"
          onClick={() => {
            localStorage.setItem(DISMISSED_KEY, '1');
            setDismissed(true);
          }}
          type="button"
        >
          Agora não
        </button>
      </div>
      <FormError message={error} />
    </section>
  );
}
