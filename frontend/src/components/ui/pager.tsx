import type { Page } from '../../api/collection';

export function Pager({
  page,
  onChange,
}: {
  page: Page<unknown>;
  onChange: (page: number) => void;
}) {
  const { current_page: current, last_page: last } = page.meta;

  return last > 1 ? (
    <div className="mt-6 flex items-center gap-3 text-sm text-muted">
      <button
        className="btn btn-quiet"
        disabled={current <= 1}
        onClick={() => onChange(current - 1)}
        type="button"
      >
        Anterior
      </button>
      Página {current} de {last}
      <button
        className="btn btn-quiet"
        disabled={current >= last}
        onClick={() => onChange(current + 1)}
        type="button"
      >
        Próxima
      </button>
    </div>
  ) : null;
}
