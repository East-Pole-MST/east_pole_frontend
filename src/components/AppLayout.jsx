import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import { useDocuments } from '../documents/DocumentsProvider.jsx';
import { buildTree } from '../documents/tree.js';
import DirectoryTree from './directoryTree.jsx';

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const { documents, folders, status, reload, createDocument, createFolder } = useDocuments();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(null); // 'document' | 'folder' | null
  const [createFailed, setCreateFailed] = useState(null);

  const documentTree = buildTree(folders, documents);

  // New documents and folders from the sidebar go at the top level.
  async function handleCreate(kind) {
    setCreating(kind);
    setCreateFailed(null);
    try {
      if (kind === 'document') {
        const document = await createDocument();
        navigate(`/documents/${document.id}`);
      } else {
        const folder = await createFolder();
        navigate(`/folders/${folder.id}`);
      }
    } catch {
      setCreateFailed(kind);
    } finally {
      setCreating(null);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main sidebar">
        <Link className="sidebar-brand" to="/" aria-label="East Pole home">
          <span className="wordmark-mark" aria-hidden="true">E</span>
          <span>east pole</span>
        </Link>
        <div className="sidebar-documents">
          <DirectoryTree treeData={documentTree} />
          {status === 'loading' && <p className="sidebar-message" role="status">Loading documents…</p>}
          {status === 'error' && (
            <p className="sidebar-message" role="alert">
              Couldn&apos;t load your documents.{' '}
              <button type="button" className="sidebar-link-button" onClick={reload}>
                Try again
              </button>
            </p>
          )}
          <div className="sidebar-create">
            <button
              type="button"
              className="sidebar-new-document"
              onClick={() => handleCreate('document')}
              disabled={creating !== null}
            >
              {creating === 'document' ? 'Creating…' : '+ New document'}
            </button>
            <button
              type="button"
              className="sidebar-new-document"
              onClick={() => handleCreate('folder')}
              disabled={creating !== null}
            >
              {creating === 'folder' ? 'Creating…' : '+ New folder'}
            </button>
          </div>
          {createFailed && (
            <p className="sidebar-message" role="alert">
              Couldn&apos;t create a {createFailed}. Try again.
            </p>
          )}
        </div>
        <div className="sidebar-footer">
          <NavLink className="sidebar-settings" to="/settings">Settings</NavLink>
          <div className="sidebar-account">
            <span className="sidebar-email" title={user?.email}>{user?.email}</span>
            <button type="button" className="sidebar-signout" onClick={() => signOut()}>
              Sign out
            </button>
          </div>
        </div>
      </aside>
      <main className="route-content">
        <Outlet />
      </main>
    </div>
  );
}
