
import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

function TreeNode({ node, depth = 0, onNavigate }) {
  const location = useLocation();
  const [expanded, setExpanded] = useState(depth < 2);

  // Document node
  if (node.type === 'document') {
    const isHomeDocument =
      location.pathname === '/' &&
      node.id === 'morning-pages';

    return (
      <li className="directory-document">
        <NavLink
          to={`/documents/${node.id}`}
          end
          className={({ isActive }) =>
            isActive || isHomeDocument
              ? 'tree-link active'
              : 'tree-link'
          }
          aria-current={isHomeDocument ? 'page' : undefined}
          onClick={onNavigate}
        >
          <span
            className="tree-file-icon"
            aria-hidden="true"
          />

          <span className="tree-label">
            {node.name}
          </span>
        </NavLink>
      </li>
    );
  }

  // Folder node
  return (
    <li className="directory-folder">
      <details
        open={expanded}
        onToggle={(event) =>
          setExpanded(event.currentTarget.open)
        }
      >
        <summary>
          <span
            className="tree-folder-icon"
            aria-hidden="true"
          />

          <span className="tree-label">
            {node.name}
          </span>
        </summary>

        {node.children?.length > 0 && (
          <ul className={depth < 3 ? 'tree-children' : 'tree-children-flat'}>
            {node.children.map((child) => (
              <TreeNode
                key={child.id}
                node={child}
                depth={depth + 1}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        )}
      </details>
    </li>
  );
}

export default function DirectoryTree({ treeData, onNavigate }) {
  if (!treeData) return null;

  return (
    <nav
      className="documents-directory"
      aria-label="Document directory"
    >
      <NavLink
        className="directory-root"
        to="/documents"
        end
        onClick={onNavigate}
      >
        <span className="tree-label">
          {treeData.name}
        </span>
      </NavLink>

      <ul>
        {treeData.children?.map((node) => (
          <TreeNode
            key={node.id}
            node={node}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
    </nav>
  );
}
