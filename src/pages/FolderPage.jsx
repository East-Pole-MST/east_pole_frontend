import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDocuments } from '../documents/DocumentsProvider.jsx';
import { displayTitle, folderOptions, folderPath, ROOT_NAME } from '../documents/tree.js';
import { useAutosave } from '../documents/useAutosave.js';
import { updateFolder } from '../services/folders.js';
import { SaveStatus } from './DocumentDetailsPage.jsx';

export default function FolderPage() {
  const { folderId } = useParams();
  const { folders, status } = useDocuments();
  const folder = folders.find((candidate) => candidate.id === folderId);

  if (status === 'loading') {
    return (
      <section className="simple-page" aria-busy="true">
        <p role="status">Opening folder…</p>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section className="simple-page">
        <h1>Couldn&apos;t open this folder</h1>
        <p>Your documents didn&apos;t load. Use Try again in the sidebar.</p>
      </section>
    );
  }

  if (!folder) {
    return (
      <section className="simple-page">
        <h1>Folder not found</h1>
        <p>It may have been deleted. Choose a folder or document from the directory.</p>
      </section>
    );
  }

  return <FolderView key={folder.id} folder={folder} />;
}

function FolderView({ folder }) {
  const navigate = useNavigate();
  const { folders, documents, patchFolder, deleteFolder, createDocument, createFolder } = useDocuments();
  const { status, queue, retry, discard } = useAutosave((changes) => updateFolder(folder.id, changes));
  const [name, setName] = useState(folder.name);
  const [parentId, setParentId] = useState(folder.parent_id ?? '');
  const [busy, setBusy] = useState(null); // 'document' | 'folder' | 'delete' | null
  const [failure, setFailure] = useState(null);
  const nameInput = useRef(null);

  const subfolders = folders.filter((candidate) => candidate.parent_id === folder.id);
  const folderDocuments = documents.filter((doc) => doc.folder_id === folder.id);
  const isEmpty = subfolders.length === 0 && folderDocuments.length === 0;

  // A folder that was just created: put the cursor in its name, ready to type over.
  useEffect(() => {
    if (folder.name === 'New folder' && isEmpty) {
      nameInput.current?.focus();
      nameInput.current?.select();
    }
    // Only when the page opens, not on every change.
  }, []);

  function handleNameChange(event) {
    const nextName = event.target.value;
    setName(nextName);
    patchFolder(folder.id, { name: nextName });
    queue({ name: nextName });
  }

  function handleMove(event) {
    const nextParentId = event.target.value;
    setParentId(nextParentId);
    patchFolder(folder.id, { parent_id: nextParentId || null });
    queue({ parent_id: nextParentId || null });
  }

  async function handleCreate(kind) {
    setBusy(kind);
    setFailure(null);
    try {
      if (kind === 'document') {
        const document = await createDocument({ folderId: folder.id });
        navigate(`/documents/${document.id}`);
      } else {
        const subfolder = await createFolder({ parentId: folder.id });
        navigate(`/folders/${subfolder.id}`);
      }
    } catch {
      setFailure(`Couldn't create a ${kind}. Check your connection and try again.`);
      setBusy(null);
    }
  }

  async function handleDelete() {
    const destination = parentId ? folderPath(folders, parentId) : ROOT_NAME;
    const message = isEmpty
      ? `Delete the folder "${displayTitle(name)}"?`
      : `Delete the folder "${displayTitle(name)}"? Everything in it moves to "${destination}". No documents are deleted.`;
    if (!window.confirm(message)) return;

    setBusy('delete');
    setFailure(null);
    discard();
    try {
      const newParentId = await deleteFolder(folder.id);
      navigate(newParentId ? `/folders/${newParentId}` : '/documents', { replace: true });
    } catch {
      setFailure("Couldn't delete this folder. Check your connection and try again.");
      setBusy(null);
    }
  }

  return (
    <section className="document-page folder-page">
      <div className="document-toolbar">
        <SaveStatus status={status} onRetry={retry} />
        <div className="document-actions">
          <label className="location-field">
            <span>Inside</span>
            <select value={parentId} onChange={handleMove}>
              {folderOptions(folders, folder.id).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="document-delete" onClick={handleDelete} disabled={busy !== null}>
            {busy === 'delete' ? 'Deleting…' : 'Delete folder'}
          </button>
        </div>
      </div>
      {failure && (
        <p className="document-error" role="alert">
          {failure}
        </p>
      )}

      <h1 className="document-title">
        <input ref={nameInput} aria-label="Folder name" placeholder="Untitled" value={name} onChange={handleNameChange} />
      </h1>

      {isEmpty ? (
        <p className="folder-empty">This folder is empty.</p>
      ) : (
        <ul className="folder-contents" aria-label="In this folder">
          {subfolders.map((subfolder) => (
            <li key={subfolder.id}>
              <Link to={`/folders/${subfolder.id}`}>
                <span className="tree-folder-icon" aria-hidden="true" />
                {displayTitle(subfolder.name)}
              </Link>
            </li>
          ))}
          {folderDocuments.map((doc) => (
            <li key={doc.id}>
              <Link to={`/documents/${doc.id}`}>
                <span className="tree-file-icon" aria-hidden="true" />
                {displayTitle(doc.title)}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="folder-create">
        <button type="button" className="page-button" onClick={() => handleCreate('document')} disabled={busy !== null}>
          {busy === 'document' ? 'Creating…' : '+ New document here'}
        </button>
        <button type="button" className="page-button" onClick={() => handleCreate('folder')} disabled={busy !== null}>
          {busy === 'folder' ? 'Creating…' : '+ New folder here'}
        </button>
      </div>
    </section>
  );
}
