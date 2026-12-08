import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const linkClass = ({ isActive }) => (isActive ? 'tree-link active' : 'tree-link');

function TreeNode({ node, depth = 0, onNavigate }) {
  const [expanded, setExpanded] = useState(depth < 2);

  // Document node
  if (node.type === 'document') {
    return (
      <li className="directory-document">
        <NavLink to={`/documents/${node.id}`} end className={linkClass} onClick={onNavigate}>
          <span className="tree-file-icon" aria-hidden="true" />
          <span className="tree-label">{node.name}</span>
        </NavLink>
      </li>
    );
  }

  // Folder node: the arrow shows or hides its contents, the name opens the folder page
  return (
    <li className="directory-folder">
      <div className="tree-folder-row">
        <button
          type="button"
          className="tree-toggle"
          aria-expanded={expanded}
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.name}`}
          onClick={() => setExpanded((open) => !open)}
        />
        <NavLink to={`/folders/${node.id}`} end className={linkClass} onClick={onNavigate}>
          <span className="tree-folder-icon" aria-hidden="true" />
          <span className="tree-label">{node.name}</span>
        </NavLink>
      </div>
      {expanded && node.children.length > 0 && (
        <ul className={depth < 3 ? 'tree-children' : 'tree-children-flat'}>
          {node.children.map((child) => (
            <TreeNode key={child.id} node={child} depth={depth + 1} onNavigate={onNavigate} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function DirectoryTree({ treeData, onNavigate }) {
  const location = useLocation();
  if (!treeData) return null;

  // The home page shows the same "My documents" overview as /documents.
  const atHome = location.pathname === '/';

  return (
    <nav className="documents-directory" aria-label="Document directory">
      <NavLink
        className={({ isActive }) => (isActive || atHome ? 'directory-root active' : 'directory-root')}
        to="/documents"
        end
        aria-current={atHome ? 'page' : undefined}
        onClick={onNavigate}
      >
        <span className="tree-label">{treeData.name}</span>
      </NavLink>
      <ul>
        {treeData.children.map((node) => (
          <TreeNode key={node.id} node={node} onNavigate={onNavigate} />
        ))}
      </ul>
    </nav>
  );
}
