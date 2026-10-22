export default function directoryTree({ treeData, onSelect }) {
  const renderTree = (node) => {
    if (!node) return null;

    return (
      <li key={node.id}>
        <span onClick={() => onSelect(node)}>{node.name}</span>
        {node.children && node.children.length > 0 && (
          <ul>
            {node.children.map((child) => renderTree(child))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="directory-tree">
      <ul>
        {renderTree(treeData)}
      </ul>
    </div>
  );
}   