import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import BookmarkNameDialog from '../components/BookmarkNameDialog.jsx';
import BookmarkRail from '../components/BookmarkRail.jsx';
import ImportImageDialog from '../components/ImportImageDialog.jsx';
import MarkdownCanvas from '../components/markdownCanvas.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { useDocuments } from '../documents/DocumentsProvider.jsx';
import { useBookmarks } from '../documents/useBookmarks.js';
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
  const { user } = useAuth();
  const { folders, patchDocument, deleteDocument } = useDocuments();
  const { status, queue, retry, discard } = useAutosave((changes) => updateDocument(document.id, changes));
  const { bookmarks, status: bookmarkStatus, add: addBookmark, remove: removeBookmark } = useBookmarks(
    document.id,
    user?.id,
  );
  const [title, setTitle] = useState(document.title);
  const [folderId, setFolderId] = useState(document.folder_id ?? '');
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [importing, setImporting] = useState(false);
  const [hasContent, setHasContent] = useState(document.content.trim() !== '');
  const [bookmarkDraft, setBookmarkDraft] = useState(null); // { anchor, initialValue }
  const [bookmarkError, setBookmarkError] = useState(null);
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

  // Asks for a name first; the bookmark is only written once it is confirmed.
  function handleStartBookmark() {
    const anchor = canvasRef.current?.getAnchorAtCursor();
    if (!anchor) return;

    setBookmarkError(null);
    setBookmarkDraft({ anchor, initialValue: `Bookmark ${bookmarks.length + 1}` });
  }

  async function handleConfirmBookmark(label) {
    if (!bookmarkDraft) return;
    const { anchor } = bookmarkDraft;
    setBookmarkDraft(null);

    try {
      await addBookmark({ ...anchor, label });
    } catch (error) {
      setBookmarkError(describeBookmarkError(error));
    }
  }

  function handleJump(bookmark) {
    canvasRef.current?.jumpTo(bookmark);
  }

  async function handleRemoveBookmark(bookmark) {
    setBookmarkError(null);
    try {
      await removeBookmark(bookmark.id);
    } catch (error) {
      setBookmarkError(describeBookmarkError(error));
    }
  }

  return (
    <section className="document-page document-page-editor">
      <header className="document-header">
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
            <button type="button" className="page-button" onClick={handleStartBookmark}>
              Bookmark
            </button>
            <button type="button" className="page-button" onClick={() => setImporting(true)}>
              Import image
            </button>
            <button type="button" className="document-delete" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>

        {deleteFailed && (
          <p className="document-error" role="alert">
            Couldn&apos;t delete this document. Check your connection and try again.
          </p>
        )}
        {bookmarkError && (
          <p className="document-error" role="alert">
            {bookmarkError}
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
      </header>

      <BookmarkRail
        bookmarks={bookmarks}
        onJump={handleJump}
        onDelete={handleRemoveBookmark}
        unavailable={bookmarkStatus === 'error'}
      />

      <div className="document-body">
        <MarkdownCanvas
          ref={canvasRef}
          content={document.content}
          onChange={handleContentChange}
          bookmarks={bookmarks}
        />
      </div>

      {bookmarkDraft && (
        <BookmarkNameDialog
          initialValue={bookmarkDraft.initialValue}
          onConfirm={handleConfirmBookmark}
          onCancel={() => setBookmarkDraft(null)}
        />
      )}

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

// The bookmarks table arrives with a migration. Until it is deployed, every request
// fails with PostgREST's "table not found" code, which is not a connection problem.
function describeBookmarkError(error) {
  const code = error?.code;
  const message = error?.message ?? '';

  if (code === 'PGRST205' || /could not find the table/i.test(message)) {
    return "Bookmarks aren't set up on the server yet.";
  }
  return "Couldn't save that bookmark. Check your connection and try again.";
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
