import { useCallback, useEffect, useRef, useState } from 'react';

export const AUTOSAVE_DELAY_MS = 800;

export function useAutosave(save, delay = AUTOSAVE_DELAY_MS) {
  const [status, setStatus] = useState('saved');
  // Read at save time, so callers needn't memoize.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);
  const pending = useRef({});
  const timer = useRef(null);
  const inFlight = useRef(null);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (inFlight.current) await inFlight.current;

    const changes = pending.current;
    if (Object.keys(changes).length === 0) return;
    pending.current = {};
    setStatus('saving');

    inFlight.current = saveRef.current(changes)
      .then(() => {
        setStatus(Object.keys(pending.current).length === 0 ? 'saved' : 'unsaved');
      })
      .catch(() => {
        // Newer edits made during the failed save win.
        pending.current = { ...changes, ...pending.current };
        setStatus('error');
      })
      .finally(() => {
        inFlight.current = null;
      });

    await inFlight.current;
  }, []);

  const queue = useCallback(
    (changes) => {
      pending.current = { ...pending.current, ...changes };
      setStatus('unsaved');
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    },
    [flush, delay],
  );

  const discard = useCallback(() => {
    clearTimeout(timer.current);
    pending.current = {};
    setStatus('saved');
  }, []);

  useEffect(() => () => void flush(), [flush]);

  useEffect(() => {
    if (status === 'saved') return undefined;

    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);

  return { status, queue, retry: flush, discard };
}
