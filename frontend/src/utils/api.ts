export type ApiCollection<T> = T[] | { data?: T[] };

/** A API devolve listas simples como array e listas paginadas em `data`. */
export const collectionItems = <T>(collection: ApiCollection<T> | null | undefined): T[] =>
  Array.isArray(collection) ? collection : (collection?.data ?? []);
