import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthProvider.jsx';
import * as documentsService from '../services/documents.js';
import * as foldersService from '../services/folders.js';

const DocumentsContext = createContext(null);

// Holds the signed-in user's folders and document list for the sidebar, and keeps
// them in step when anything is created, renamed, moved or deleted. Document
// content is loaded and saved by the document page itself, not kept here.
//
// Pages save title, name and location changes through useAutosave, and call
// patchDocument / patchFolder so the sidebar shows the change right away.
export function DocumentsProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [documents, setDocuments] = useState([]);
  const [folders, setFolders] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!userId) return undefined;

    let cancelled = false;
    setStatus('loading');
    Promise.all([documentsService.listDocuments(), foldersService.listFolders()])
      .then(([documentRows, folderRows]) => {
        if (cancelled) return;
        setDocuments(documentRows);
        setFolders(folderRows);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  const createDocument = useCallback(
    async ({ folderId = null } = {}) => {
      const document = await documentsService.createDocument(userId, { folderId });
      setDocuments((current) => [...current, document]);
      return document;
    },
    [userId],
  );

  const patchDocument = useCallback((id, changes) => {
    setDocuments((current) => current.map((doc) => (doc.id === id ? { ...doc, ...changes } : doc)));
  }, []);

  // Bookmarks save straight away (no autosave delay). The sidebar updates first and
  // goes back to how it was if the save fails; the error is passed on to the caller.
  const setBookmarked = useCallback(
    async (id, bookmarked) => {
      const previous = documents.find((doc) => doc.id === id)?.bookmarked_at ?? null;
      const bookmarkedAt = bookmarked ? new Date().toISOString() : null;
      setDocuments((current) => current.map((doc) => (doc.id === id ? { ...doc, bookmarked_at: bookmarkedAt } : doc)));
      try {
        await documentsService.updateDocument(id, { bookmarked_at: bookmarkedAt });
      } catch (error) {
        setDocuments((current) => current.map((doc) => (doc.id === id ? { ...doc, bookmarked_at: previous } : doc)));
        throw error;
      }
    },
    [documents],
  );

  const deleteDocument = useCallback(async (id) => {
    await documentsService.deleteDocument(id);
    setDocuments((current) => current.filter((doc) => doc.id !== id));
  }, []);

  const createFolder = useCallback(
    async ({ parentId = null } = {}) => {
      const folder = await foldersService.createFolder(userId, { parentId });
      setFolders((current) => [...current, folder]);
      return folder;
    },
    [userId],
  );

  const patchFolder = useCallback((id, changes) => {
    setFolders((current) => current.map((folder) => (folder.id === id ? { ...folder, ...changes } : folder)));
  }, []);

  // Mirrors the delete_folder database function: what was inside moves up a level.
  const deleteFolder = useCallback(
    async (id) => {
      const parentId = folders.find((folder) => folder.id === id)?.parent_id ?? null;
      await foldersService.deleteFolder(id);
      setFolders((current) =>
        current
          .filter((folder) => folder.id !== id)
          .map((folder) => (folder.parent_id === id ? { ...folder, parent_id: parentId } : folder)),
      );
      setDocuments((current) =>
        current.map((doc) => (doc.folder_id === id ? { ...doc, folder_id: parentId } : doc)),
      );
      return parentId;
    },
    [folders],
  );

  const value = useMemo(
    () => ({
      documents,
      folders,
      status,
      reload,
      createDocument,
      patchDocument,
      setBookmarked,
      deleteDocument,
      createFolder,
      patchFolder,
      deleteFolder,
    }),
    [
      documents,
      folders,
      status,
      reload,
      createDocument,
      patchDocument,
      setBookmarked,
      deleteDocument,
      createFolder,
      patchFolder,
      deleteFolder,
    ],
  );

  return <DocumentsContext.Provider value={value}>{children}</DocumentsContext.Provider>;
}

export function useDocuments() {
  const context = useContext(DocumentsContext);
  if (!context) {
    throw new Error('useDocuments must be used inside <DocumentsProvider>.');
  }
  return context;
}
