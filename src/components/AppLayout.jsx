import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import DirectoryTree from './directoryTree.jsx';
import { documentTree } from '../mockData/markdownCard.js';

export default function AppLayout() {
  const { user, signOut } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main sidebar">
        <Link className="sidebar-brand" to="/" aria-label="East Pole home">
          <span className="wordmark-mark" aria-hidden="true">E</span>
          <span>east pole</span>
        </Link>
        <DirectoryTree treeData={documentTree} />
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
