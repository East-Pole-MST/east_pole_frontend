import { Link, NavLink, Outlet } from 'react-router-dom';
import DirectoryTree from './directoryTree.jsx';
import { documentTree } from '../mockData/markdownCard.js';

export default function AppLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main sidebar">
        <Link className="sidebar-brand" to="/" aria-label="East Pole home">
          <span className="wordmark-mark" aria-hidden="true">E</span>
          <span>east pole</span>
        </Link>
        <DirectoryTree treeData={documentTree} />
        <NavLink className="sidebar-settings" to="/settings">Settings</NavLink>
      </aside>
      <main className="route-content">
        <Outlet />
      </main>
    </div>
  );
}
