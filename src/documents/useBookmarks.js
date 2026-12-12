import { useCallback, useEffect, useState } from 'react';
import * as bookmarksService from '../services/bookmarks.js';

// Failures become a status, not a throw, so the page keeps working.
export function useBookmarks(documentId, ownerId) {
  const [bookmarks, setBookmarks] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');

    bookmarksService
      .listBookmarks(documentId)
      .then((rows) => {
        if (cancelled) return;
        setBookmarks(rows);
        setStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setBookmarks([]);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const add = useCallback(
    async (anchor) => {
      const bookmark = await bookmarksService.createBookmark(ownerId, documentId, anchor);
      setBookmarks((current) => [...current, bookmark]);
      return bookmark;
    },
    [documentId, ownerId],
  );

  const remove = useCallback(async (id) => {
    await bookmarksService.deleteBookmark(id);
    setBookmarks((current) => current.filter((bookmark) => bookmark.id !== id));
  }, []);

  return { bookmarks, status, add, remove };
}