import { Link, NavLink } from 'react-router-dom';

function TreeNode({ node, depth = 0 }) {
  if (node.type === 'document') {
    return (
      <li className="directory-document">
        <NavLink to={`/documents/${node.id}`} end>
          <span className="tree-file-icon" aria-hidden="true" />
          {node.name}
        </NavLink>
      </li>
    );
  }

  return (
    <li className="directory-folder">
      <details open={depth < 2}>
        <summary>
          <span className="tree-folder-icon" aria-hidden="true" />
          {node.name}
        </summary>
        {node.children?.length > 0 && (
          <ul>
            {node.children.map((child) => (
              <TreeNode key={child.id} node={child} depth={depth + 1} />
            ))}
          </ul>
        )}
      </details>
    </li>
  );
}

export default function DirectoryTree({ treeData }) {
  if (!treeData) return null;

  return (
    <nav className="documents-directory" aria-label="Document directory">
      <Link className="directory-root" to="/documents">
        {treeData.name}
      </Link>
      <ul>
        {treeData.children?.map((node) => (
          <TreeNode key={node.id} node={node} />
        ))}
      </ul>
    </nav>
  );
}
