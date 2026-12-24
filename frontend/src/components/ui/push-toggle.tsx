import type { ReactNode } from 'react';
import { usePush } from '../../hooks/use-push';
import type { PushState } from '../../services/push-service';
import { FormError } from './form-field';

const help: Partial<Record<PushState, ReactNode>> = {
  install: (
    <>
      No iPhone e no iPad, os avisos só funcionam com o PetGuardian na tela de
      início. No Safari, toque em <strong>Compartilhar</strong> e em{' '}
      <strong>Adicionar à Tela de Início</strong>. Depois abra por lá, entre na
      conta e volte aqui. É preciso o iOS 16.4 ou mais novo.
    </>
  ),
  denied:
    'Os avisos estão bloqueados neste navegador. Abra as configurações do site, permita as notificações e recarregue a página.',
  unsupported:
    'Este navegador não mostra avisos com o site fechado. Tente pelo Chrome, Edge, Firefox ou Safari atualizado, fora da janela anônima.',
};

/** Switch of the notifications shown on this device with the site closed. */
export function PushToggle() {
  const { state, busy, error, enable, disable } = usePush();

  if (state === null || state === 'unavailable') {
    return null;
  }

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="text-xl">Avisos com o site fechado</h3>
      {help[state] ? (
        <p className="mt-2">{help[state]}</p>
      ) : (
        <>
          <p className="mt-2 text-muted">
            Só mensagens, ofertas de ajuda e comentários nos seus pets. O texto
            não aparece na tela.
          </p>
          <label className="mt-2 flex min-h-12 cursor-pointer items-center gap-3">
            <input
              checked={state === 'on'}
              className="size-5 shrink-0 accent-care"
              disabled={busy}
              type="checkbox"
              onChange={() => {
                void (state === 'on' ? disable() : enable());
              }}
            />
            Avisar neste aparelho
          </label>
        </>
      )}
      <FormError message={error} />
    </div>
  );
}
