import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthProvider.jsx';
import * as documentsService from '../services/documents.js';
import * as foldersService from '../services/folders.js';

const DocumentsContext = createContext(null);

export function DocumentsProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [documents, setDocuments] = useState([]);
  const [folders, setFolders] = useState([]);
  const [status, setStatus] = useState('loading');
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

  // Saved immediately; the sidebar updates first and reverts if the save fails.
  const setStarred = useCallback(
    async (id, starred) => {
      const previous = documents.find((doc) => doc.id === id)?.starred_at ?? null;
      const starredAt = starred ? new Date().toISOString() : null;
      setDocuments((current) => current.map((doc) => (doc.id === id ? { ...doc, starred_at: starredAt } : doc)));
      try {
        await documentsService.updateDocument(id, { starred_at: starredAt });
      } catch (error) {
        setDocuments((current) => current.map((doc) => (doc.id === id ? { ...doc, starred_at: previous } : doc)));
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

  // Mirrors the delete_folder database function.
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
      setStarred,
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
      setStarred,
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
