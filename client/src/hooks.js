import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

/** Loads data for a page. `reload` refreshes it without flashing the loading state. */
export function useFetch(path, params) {
  const key = JSON.stringify(params ?? {});
  const [state, setState] = useState({ data: null, error: null });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current; // ignore replies that arrive out of order
    try {
      const data = await api.get(path, JSON.parse(key));
      if (id === latest.current) setState({ data, error: null });
    } catch (error) {
      if (id === latest.current) setState((s) => ({ ...s, error }));
    }
  }, [path, key]);

  useEffect(() => {
    reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  return { ...state, reload };
}

/** Runs one action at a time and keeps its error, for forms and buttons. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (action) => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      setError(err);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, fields: error?.fields ?? {}, run };
}
