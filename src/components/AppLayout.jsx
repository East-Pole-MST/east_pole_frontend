
import { useState, useRef } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import DirectoryTree from './directoryTree.jsx';
import { documentTree } from '../mockData/markdownCard.js';

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const toggleRef = useRef(null);
  const contentRef = useRef(null);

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

  return (
    <div className="app-shell" onKeyDown={handleKeyDown}>

      {/* Mobile navigation header */}
      <header className="mobile-header">
        <button
          ref={toggleRef}
          type="button"
          className="sidebar-toggle"
          aria-label={
            sidebarOpen ? 'Close navigation' : 'Open navigation'
          }
          aria-expanded={sidebarOpen}
          aria-controls="main-sidebar"
          onClick={() => setSidebarOpen((open) => !open)}
        >
          <span aria-hidden="true">
            {sidebarOpen ? '✕' : '☰'}
          </span>
        </button>

        <span className="mobile-brand">East Pole</span>
      </header>

      {/* Shared navigation sidebar */}
      <aside
        id="main-sidebar"
        className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}
        aria-label="Main sidebar"
      >
        <Link
          className="sidebar-brand"
          to="/"
          aria-label="East Pole home"
          onClick={closeSidebar}
        >
          <span className="wordmark-mark" aria-hidden="true">
            E
          </span>
          <span>East Pole</span>
        </Link>

        <DirectoryTree
          treeData={documentTree}
          onNavigate={closeSidebar}
        />

        <NavLink
          className="sidebar-settings"
          to="/settings"
          end
          onClick={closeSidebar}
        >
          Settings
        </NavLink>
      </aside>

      {/* Current page content */}
      <main
        ref={contentRef}
        className="route-content"
        tabIndex={-1}
      >
        <Outlet />
      </main>

    </div>
  );
}
