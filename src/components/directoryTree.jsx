import { useState } from 'react';
import { NavLink } from 'react-router-dom';

function TreeNode({ node, onNavigate }) {
  const [expanded, setExpanded] = useState(true);

  if (node.type === 'document') {
    return (
      <li className="directory-document">
        <NavLink to={`/documents/${node.id}`} end onClick={onNavigate}>
          <span className="tree-file-icon" aria-hidden="true" />
          <span className="tree-label">{node.name}</span>
        </NavLink>
      </li>
    );
  }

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
        <NavLink to={`/folders/${node.id}`} end onClick={onNavigate}>
          <span className="tree-folder-icon" aria-hidden="true" />
          <span className="tree-label">{node.name}</span>
        </NavLink>
      </div>
      {expanded && node.children.length > 0 && (
        <ul>
          {node.children.map((child) => (
            <TreeNode key={child.id} node={child} onNavigate={onNavigate} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function DirectoryTree({ treeData, onNavigate }) {
  if (!treeData) return null;

  return (
    <nav className="documents-directory" aria-label="Document directory">
      <NavLink className="directory-root" to="/documents" end onClick={onNavigate}>
        {treeData.name}
      </NavLink>
      <ul>
        {treeData.children.map((node) => (
          <TreeNode key={node.id} node={node} onNavigate={onNavigate} />
        ))}
      </ul>
    </nav>
  );
}
