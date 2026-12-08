import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const linkClass = ({ isActive }) => (isActive ? 'tree-link active' : 'tree-link');

// The star on the right of a document row. Its name stays the same and aria-pressed
// says whether the document is bookmarked, so screen readers announce "Bookmark
// Garden plan, toggle button, pressed".
function BookmarkToggle({ node, onToggleBookmark }) {
  return (
    <button
      type="button"
      className={node.bookmarked ? 'tree-bookmark bookmarked' : 'tree-bookmark'}
      aria-label={`Bookmark ${node.name}`}
      aria-pressed={node.bookmarked}
      title={node.bookmarked ? 'Remove bookmark' : 'Bookmark'}
      onClick={() => onToggleBookmark?.(node)}
    >
      <span aria-hidden="true">{node.bookmarked ? '★' : '☆'}</span>
    </button>
  );
}

function TreeNode({ node, depth = 0, onNavigate, onToggleBookmark }) {
  const [expanded, setExpanded] = useState(depth < 2);

  // Document node: the name opens it, the star bookmarks it
  if (node.type === 'document') {
    return (
      <li className={node.shortcut ? 'directory-document directory-shortcut' : 'directory-document'}>
        <div className="tree-document-row">
          <NavLink to={`/documents/${node.id}`} end className={linkClass} onClick={onNavigate}>
            <span className="tree-file-icon" aria-hidden="true" />
            <span className="tree-label">{node.name}</span>
          </NavLink>
          <BookmarkToggle node={node} onToggleBookmark={onToggleBookmark} />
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
          onToggleBookmark={onToggleBookmark}
        />
      ))}
    </ul>
  );

  // Bookmarks: shortcuts to bookmarked documents. It has no page of its own, so the
  // whole row shows or hides the shortcuts.
  if (node.type === 'bookmarks') {
    return (
      <li className="directory-folder directory-bookmarks">
        <button
          type="button"
          className="tree-bookmarks-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          <span className="tree-toggle-icon" aria-hidden="true" />
          <span className="tree-bookmarks-icon" aria-hidden="true">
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

export default function DirectoryTree({ treeData, onNavigate, onToggleBookmark }) {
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
          <TreeNode key={node.id} node={node} onNavigate={onNavigate} onToggleBookmark={onToggleBookmark} />
        ))}
      </ul>
    </nav>
  );
}
