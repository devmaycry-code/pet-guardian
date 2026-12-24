/** Stops an account from commenting and talking, or lets it do so again. */
export function AccountRestriction({
  restricted,
  busy,
  onChange,
}: {
  restricted: boolean;
  busy: boolean;
  onChange: (restricted: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button
        className="btn btn-quiet"
        disabled={busy}
        onClick={() => onChange(!restricted)}
        type="button"
      >
        {restricted ? 'Permitir de novo' : 'Impedir de comentar e conversar'}
      </button>
      {restricted ? (
        <span className="font-semibold text-danger">
          Conta impedida de comentar e conversar
        </span>
      ) : null}
    </div>
  );
}
