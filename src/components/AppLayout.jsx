import { useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import { useDocuments } from '../documents/DocumentsProvider.jsx';
import { buildTree } from '../documents/tree.js';
import DirectoryTree from './directoryTree.jsx';

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const { documents, folders, status, reload, createDocument, createFolder, setStarred } = useDocuments();
  const navigate = useNavigate();
  const location = useLocation();
  // On a document page the shell stops scrolling; only the document body does.
  const isDocumentPage = /^\/documents\/[^/]+$/.test(location.pathname);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [creating, setCreating] = useState(null); // 'document' | 'folder' | null
  const [createFailed, setCreateFailed] = useState(null);
  const [starFailed, setStarFailed] = useState(false);
  const toggleRef = useRef(null);
  const contentRef = useRef(null);

  const documentTree = buildTree(folders, documents);

  function closeSidebar() {
    if (sidebarOpen) {
      setSidebarOpen(false);
      contentRef.current?.focus();
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape' && sidebarOpen) {
      setSidebarOpen(false);
      toggleRef.current?.focus();
    }
  }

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
      // On small screens, show the new page; it puts the cursor in its title itself.
      setSidebarOpen(false);
    } catch {
      setCreateFailed(kind);
    } finally {
      setCreating(null);
    }
  }

  async function handleToggleStar(node) {
    setStarFailed(false);
    try {
      await setStarred(node.id, !node.starred);
    } catch {
      setStarFailed(true);
    }
  }

  return (
    <div className="app-shell" onKeyDown={handleKeyDown}>
      {/* Mobile navigation header */}
      <header className="mobile-header">
        <button
          ref={toggleRef}
          type="button"
          className="sidebar-toggle"
          aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={sidebarOpen}
          aria-controls="main-sidebar"
          onClick={() => setSidebarOpen((open) => !open)}
        >
          <span aria-hidden="true">{sidebarOpen ? '✕' : '☰'}</span>
        </button>

        <span className="mobile-brand">East Pole</span>
      </header>

      {/* Shared navigation sidebar */}
      <aside id="main-sidebar" className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`} aria-label="Main sidebar">
        <Link className="sidebar-brand" to="/" aria-label="East Pole home" onClick={closeSidebar}>
          <span className="wordmark-mark" aria-hidden="true">
            E
          </span>
          <span>East Pole</span>
        </Link>

        <div className="sidebar-documents">
          <DirectoryTree
            treeData={documentTree}
            onNavigate={closeSidebar}
            onToggleStar={handleToggleStar}
          />
          {starFailed && (
            <p className="sidebar-message" role="alert">
              Couldn&apos;t update the star. Try again.
            </p>
          )}
          {status === 'loading' && (
            <p className="sidebar-message" role="status">
              Loading documents…
            </p>
          )}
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
          <NavLink className="sidebar-settings" to="/settings" end onClick={closeSidebar}>
            Settings
          </NavLink>
          <div className="sidebar-account">
            <span className="sidebar-email" title={user?.email}>
              {user?.email}
            </span>
            <button type="button" className="sidebar-signout" onClick={() => signOut()}>
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Current page content */}
      <main ref={contentRef} className={isDocumentPage ? "route-content route-content-document" : "route-content"} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
