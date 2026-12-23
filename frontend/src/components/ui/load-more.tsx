/** Button that brings the next page of a list made with `usePagedList`. */
export function LoadMore({
  label,
  list,
}: {
  label: string;
  list: {
    loading: boolean;
    hasMore: boolean;
    more: 'idle' | 'loading' | 'failed';
    loadMore: () => Promise<void>;
  };
}) {
  if (!list.hasMore) {
    return null;
  }

  return (
    <div className="mt-8 flex flex-col items-center gap-3">
      {list.more === 'failed' ? (
        <p className="text-danger" role="alert">
          Não foi possível carregar mais. Tente de novo.
        </p>
      ) : null}
      <button
        className="btn btn-quiet"
        disabled={list.loading || list.more === 'loading'}
        onClick={() => {
          void list.loadMore();
        }}
        type="button"
      >
        {list.more === 'loading' ? 'Carregando...' : label}
      </button>
    </div>
  );
}
