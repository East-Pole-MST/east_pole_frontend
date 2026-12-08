import { useCallback, useEffect, useRef, useState } from 'react';

export const AUTOSAVE_DELAY_MS = 800;

// Saves changes shortly after the writer stops typing, by calling
// save(changes), which returns a promise. Used for documents and folders, e.g.
// useAutosave((changes) => updateDocument(id, changes)).
//
// - queue({ title }) or queue({ content }) records a change and restarts the timer.
// - Saves run one at a time; changes made during a save go in the next one.
// - A failed save keeps its changes, so the next keystroke or retry() sends them.
// - Leaving the page (unmount) saves whatever is still waiting.
//
// status: 'saved' | 'unsaved' | 'saving' | 'error'
export function useAutosave(save, delay = AUTOSAVE_DELAY_MS) {
  const [status, setStatus] = useState('saved');
  // Read the latest save function at save time, so callers needn't memoize it.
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
        // Newer edits made during the failed save win over the ones being retried.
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

  // Drops unsaved changes, for a document that is about to be deleted.
  const discard = useCallback(() => {
    clearTimeout(timer.current);
    pending.current = {};
    setStatus('saved');
  }, []);

  useEffect(() => () => void flush(), [flush]);

  // Ask before closing the tab while changes are still unsaved.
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
