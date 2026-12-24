import { useSearchParams } from 'react-router-dom';

/** Filters and page of a list kept in the address, so going back or reloading does not lose them. */
export function useAddressFilters() {
  const [params, setParams] = useSearchParams();

  return {
    get: (name: string) => params.get(name) ?? '',
    page: Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1),
    /** Changing a filter goes back to the first page. */
    set: (name: string, value: string | number) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete('page');
          if (value === '') {
            next.delete(name);
          } else {
            next.set(name, String(value));
          }
          return next;
        },
        { replace: true },
      ),
  };
}
