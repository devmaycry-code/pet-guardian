export interface Page<T> {
  data: T[];
  meta: { current_page: number; last_page: number; total: number };
}

export type ApiCollection<T> = T[] | { data?: T[] };

/** The API returns plain lists as arrays and paginated lists inside `data`. */
export const collectionItems = <T>(collection: ApiCollection<T> | null | undefined): T[] =>
  Array.isArray(collection) ? collection : (collection?.data ?? []);
