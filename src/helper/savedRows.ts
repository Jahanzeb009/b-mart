/**
 * Hands a row that was just saved to the list that shows it, so the list
 * doesn't have to wait for realtime or the next sync.
 */
type Listener = (row: any) => void;

const listeners = new Map<string, Set<Listener>>();

export const onRowSaved = (table: string, listener: Listener) => {
  const set = listeners.get(table) ?? new Set<Listener>();
  listeners.set(table, set.add(listener));
  return () => {
    set.delete(listener);
  };
};

export const rowSaved = (table: string, row: unknown) =>
  listeners.get(table)?.forEach((listener) => listener(row));
