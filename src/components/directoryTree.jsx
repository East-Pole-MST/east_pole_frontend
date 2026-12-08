import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const linkClass = ({ isActive }) => (isActive ? 'tree-link active' : 'tree-link');

// The star on the right of a document row. Its name stays the same and aria-pressed
// says whether the document is starred, so screen readers announce "Star
// Garden plan, toggle button, pressed".
function StarToggle({ node, onToggleStar }) {
  return (
    <button
      type="button"
      className={node.starred ? 'tree-star starred' : 'tree-star'}
      aria-label={`Star ${node.name}`}
      aria-pressed={node.starred}
      title={node.starred ? 'Unstar' : 'Star'}
      onClick={() => onToggleStar?.(node)}
    >
      <span aria-hidden="true">{node.starred ? '★' : '☆'}</span>
    </button>
  );
}

function TreeNode({ node, depth = 0, onNavigate, onToggleStar }) {
  const [expanded, setExpanded] = useState(depth < 2);

  // Document node: the name opens it, the star stars it
  if (node.type === 'document') {
    return (
      <li className={node.shortcut ? 'directory-document directory-shortcut' : 'directory-document'}>
        <div className="tree-document-row">
          <NavLink to={`/documents/${node.id}`} end className={linkClass} onClick={onNavigate}>
            <span className="tree-file-icon" aria-hidden="true" />
            <span className="tree-label">{node.name}</span>
          </NavLink>
          <StarToggle node={node} onToggleStar={onToggleStar} />
        </div>
      </li>
    );
  }

  const children = node.children.length > 0 && (
    <ul className={depth < 3 ? 'tree-children' : 'tree-children-flat'}>
      {node.children.map((child) => (
        <TreeNode
          key={child.id}
          node={child}
          depth={depth + 1}
          onNavigate={onNavigate}
          onToggleStar={onToggleStar}
        />
      ))}
    </ul>
  );

  // Starred: shortcuts to starred documents. It has no page of its own, so the
  // whole row shows or hides the shortcuts.
  if (node.type === 'starred') {
    return (
      <li className="directory-folder directory-starred">
        <button
          type="button"
          className="tree-starred-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          <span className="tree-toggle-icon" aria-hidden="true" />
          <span className="tree-starred-icon" aria-hidden="true">
            ★
          </span>
          <span className="tree-label">{node.name}</span>
        </button>
        {expanded &&
          (children || <p className="tree-empty">Star a document to keep a shortcut to it here.</p>)}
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
      {expanded && children}
    </li>
  );
}

export default function DirectoryTree({ treeData, onNavigate, onToggleStar }) {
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
          <TreeNode key={node.id} node={node} onNavigate={onNavigate} onToggleStar={onToggleStar} />
        ))}
      </ul>
    </nav>
  );
}
