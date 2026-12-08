import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ImportImageDialog from '../components/ImportImageDialog.jsx';
import MarkdownCanvas from '../components/markdownCanvas.jsx';
import { useDocuments } from '../documents/DocumentsProvider.jsx';
import { displayTitle, folderOptions } from '../documents/tree.js';
import { useAutosave } from '../documents/useAutosave.js';
import { getDocument, updateDocument } from '../services/documents.js';

export default function DocumentDetailsPage() {
  const { documentId } = useParams();
  const [state, setState] = useState({ status: 'loading' }); // loading | ready | missing | error
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    getDocument(documentId)
      .then((document) => {
        if (!cancelled) setState(document ? { status: 'ready', document } : { status: 'missing' });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });

    return () => {
      cancelled = true;
    };
  }, [documentId, reloadCount]);

  if (state.status === 'loading') {
    return (
      <section className="simple-page" aria-busy="true">
        <p role="status">Opening document…</p>
      </section>
    );
  }

  if (state.status === 'missing') {
    return (
      <section className="simple-page">
        <h1>Document not found</h1>
        <p>It may have been deleted. Choose a document from the directory.</p>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section className="simple-page">
        <h1>Couldn&apos;t open this document</h1>
        <p role="alert">Check your connection, then try again.</p>
        <button type="button" className="page-button" onClick={() => setReloadCount((count) => count + 1)}>
          Try again
        </button>
      </section>
    );
  }

  return <DocumentEditor key={state.document.id} document={state.document} />;
}

function DocumentEditor({ document }) {
  const navigate = useNavigate();
  const { documents, folders, patchDocument, setBookmarked, deleteDocument } = useDocuments();
  const { status, queue, retry, discard } = useAutosave((changes) => updateDocument(document.id, changes));
  const [title, setTitle] = useState(document.title);
  const [folderId, setFolderId] = useState(document.folder_id ?? '');
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [importing, setImporting] = useState(false);
  const [bookmarkFailed, setBookmarkFailed] = useState(false);
  const [hasContent, setHasContent] = useState(document.content.trim() !== '');
  const canvasRef = useRef(null);

  function handleContentChange(content) {
    setHasContent(content.trim() !== '');
    queue({ content });
  }

  // Runs only after the user confirmed in the import dialog. The editor reports the
  // change through onChange, so the normal autosave path persists it.
  function handleImportInsert(markdown, { replace }) {
    canvasRef.current?.insertMarkdown(markdown, { replace });
  }

  // The sidebar list is the source of truth, so a bookmark added there shows here too.
  const listed = documents.find((doc) => doc.id === document.id);
  const bookmarked = Boolean(listed ? listed.bookmarked_at : document.bookmarked_at);

  async function handleBookmark() {
    setBookmarkFailed(false);
    try {
      await setBookmarked(document.id, !bookmarked);
    } catch {
      setBookmarkFailed(true);
    }
  }

  function handleTitleChange(event) {
    const nextTitle = event.target.value;
    setTitle(nextTitle);
    patchDocument(document.id, { title: nextTitle });
    queue({ title: nextTitle });
  }

  function handleMove(event) {
    const nextFolderId = event.target.value;
    setFolderId(nextFolderId);
    patchDocument(document.id, { folder_id: nextFolderId || null });
    queue({ folder_id: nextFolderId || null });
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${displayTitle(title)}"? This can't be undone.`)) return;

    setDeleting(true);
    setDeleteFailed(false);
    discard();
    try {
      await deleteDocument(document.id);
      navigate(folderId ? `/folders/${folderId}` : '/documents', { replace: true });
    } catch {
      setDeleteFailed(true);
      setDeleting(false);
    }
  }

  return (
    <section className="document-page">
      <div className="document-toolbar">
        <SaveStatus status={status} onRetry={retry} />
        <div className="document-actions">
          <label className="location-field">
            <span>Folder</span>
            <select value={folderId} onChange={handleMove}>
              {folderOptions(folders).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="page-button" onClick={() => setImporting(true)}>
            Import image
          </button>
          <button type="button" className="document-delete" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
          <button
            type="button"
            className={bookmarked ? 'document-bookmark bookmarked' : 'document-bookmark'}
            aria-pressed={bookmarked}
            title={bookmarked ? 'Remove bookmark' : 'Bookmark this document'}
            onClick={handleBookmark}
          >
            <span aria-hidden="true">{bookmarked ? '★' : '☆'}</span> Bookmark
          </button>
        </div>
      </div>
      {deleteFailed && (
        <p className="document-error" role="alert">
          Couldn&apos;t delete this document. Check your connection and try again.
        </p>
      )}
      {bookmarkFailed && (
        <p className="document-error" role="alert">
          Couldn&apos;t update the bookmark. Check your connection and try again.
        </p>
      )}

      <h1 className="document-title">
        <input
          aria-label="Title"
          placeholder="Untitled"
          value={title}
          onChange={handleTitleChange}
          autoFocus={document.title === 'Untitled' && document.content === ''}
        />
      </h1>
      <MarkdownCanvas ref={canvasRef} content={document.content} onChange={handleContentChange} />
      {importing && (
        <ImportImageDialog
          hasContent={hasContent}
          onInsert={handleImportInsert}
          onClose={() => setImporting(false)}
        />
      )}
    </section>
  );
}

const STATUS_TEXT = {
  saved: 'Saved',
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
};

export function SaveStatus({ status, onRetry }) {
  if (status === 'error') {
    return (
      <p className="save-status save-status-error" role="alert">
        Couldn&apos;t save your changes.{' '}
        <button type="button" className="save-retry" onClick={onRetry}>
          Try again
        </button>
      </p>
    );
  }

  return <p className="save-status">{STATUS_TEXT[status]}</p>;
}
