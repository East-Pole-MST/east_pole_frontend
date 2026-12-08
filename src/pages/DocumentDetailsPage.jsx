import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import BackgroundDialog from '../components/BackgroundDialog.jsx';
import BookmarkNameDialog from '../components/BookmarkNameDialog.jsx';
import BookmarkRail from '../components/BookmarkRail.jsx';
import ImportImageDialog from '../components/ImportImageDialog.jsx';
import MarkdownCanvas from '../components/markdownCanvas.jsx';
import { useDocuments } from '../documents/DocumentsProvider.jsx';
import { parseBackground } from '../documents/backgrounds.js';
import { useBookmarks } from '../documents/useBookmarks.js';
import { displayTitle, folderOptions } from '../documents/tree.js';
import { useAutosave } from '../documents/useAutosave.js';
import { clearBackground, getDocument, updateDocument } from '../services/documents.js';
import {
  getImageUrls,
  IMAGE_FOLDERS,
  IMAGE_TYPES,
  imageName,
  resolveImageSrc,
  uploadImage,
  uploadSrc,
  validateImage,
} from '../services/images.js';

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

// The address of the image to show behind the document, or null. Example photos ship
// with the app; the user's own images need a signed URL from Supabase Storage.
function useBackgroundUrl(value) {
  const parsed = parseBackground(value);
  const path = parsed?.kind === 'upload' ? parsed.path : null;
  const [signed, setSigned] = useState({ path: null, url: null });

  useEffect(() => {
    if (!path) return undefined;
    let cancelled = false;
    getImageUrls([path])
      .then((urls) => {
        if (!cancelled) setSigned({ path, url: urls[path] ?? null });
      })
      .catch(() => {
        if (!cancelled) setSigned({ path, url: null });
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (parsed?.kind === 'stock') return parsed.image.src;
  return path && signed.path === path ? signed.url : null;
}

function DocumentEditor({ document }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { documents, folders, patchDocument, setStarred, deleteDocument } = useDocuments();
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
  const [choosingBackground, setChoosingBackground] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(0);
  const [imageProblem, setImageProblem] = useState(null);
  const [background, setBackground] = useState(document.background_image ?? null);
  const backgroundUrl = useBackgroundUrl(background);
  const [starFailed, setStarFailed] = useState(false);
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

  // The sidebar list is the source of truth, so a star added there shows here too.
  const listed = documents.find((doc) => doc.id === document.id);
  const starred = Boolean(listed ? listed.starred_at : document.starred_at);

  async function handleStar() {
    setStarFailed(false);
    try {
      await setStarred(document.id, !starred);
    } catch {
      setStarFailed(true);
    }
  }

  // Images go into the text where the cursor is. Each is uploaded to the user's own
  // storage first; the editor then reports the new Markdown, which autosave saves.
  async function insertImages(files) {
    const images = Array.from(files);
    const invalid = images.map(validateImage).find(Boolean);
    if (invalid) {
      setImageProblem(invalid);
      return;
    }

    setImageProblem(null);
    setUploadingImages((count) => count + images.length);
    for (const file of images) {
      try {
        const path = await uploadImage(user.id, file, { folder: IMAGE_FOLDERS.document });
        canvasRef.current?.insertImage({ src: uploadSrc(path), alt: imageName(path) });
      } catch {
        setImageProblem("Couldn't upload the image. Check your connection and try again.");
      } finally {
        setUploadingImages((count) => count - 1);
      }
    }
  }

  function handleImageInput(event) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length > 0) insertImages(files);
  }

  // Saved like any other change, so it shows "Saved" and can be retried.
  function chooseBackground(value) {
    setBackground(value);
    queue({ background_image: value });
  }

  // The image is gone from storage: no document should keep pointing at it.
  async function handleImageDeleted(value) {
    if (background === value) chooseBackground(null);
    await clearBackground(value);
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
    <>
      {/* Outside the document's section, so the section (the paper) sits above it. */}
      {backgroundUrl && (
        <div className="document-backdrop" aria-hidden="true" style={{ backgroundImage: `url("${backgroundUrl}")` }} />
      )}
      <section className={`document-page document-page-editor${backgroundUrl ? ' has-background' : ''}`}>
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
              <label className={uploadingImages > 0 ? 'page-button file-button busy' : 'page-button file-button'}>
                Insert image
                <input
                  className="visually-hidden"
                  type="file"
                  accept={IMAGE_TYPES.join(',')}
                  multiple
                  onChange={handleImageInput}
                />
              </label>
              <button type="button" className="page-button" onClick={() => setImporting(true)}>
                Read from image
              </button>
              <button
                type="button"
                className="page-button"
                aria-haspopup="dialog"
                onClick={() => setChoosingBackground(true)}
              >
                Background
              </button>
              <button type="button" className="document-delete" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
              <button
                type="button"
                className={starred ? 'document-star starred' : 'document-star'}
                aria-pressed={starred}
                title={starred ? 'Unstar' : 'Star this document'}
                onClick={handleStar}
              >
                <span aria-hidden="true">{starred ? '★' : '☆'}</span> Star
              </button>
            </div>
          </div>

          {deleteFailed && (
            <p className="document-error" role="alert">
              Couldn&apos;t delete this document. Check your connection and try again.
            </p>
          )}
          {uploadingImages > 0 && (
            <p className="document-notice" role="status">
              Uploading {uploadingImages === 1 ? 'image' : `${uploadingImages} images`}…
            </p>
          )}
          {imageProblem && (
            <p className="document-error" role="alert">
              {imageProblem}
            </p>
          )}
          {starFailed && (
            <p className="document-error" role="alert">
              Couldn&apos;t update the star. Check your connection and try again.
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
            onImageFiles={insertImages}
            resolveImageSrc={resolveImageSrc}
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
        {choosingBackground && (
          <BackgroundDialog
            userId={user.id}
            current={background}
            onChoose={chooseBackground}
            onImageDeleted={handleImageDeleted}
            onClose={() => setChoosingBackground(false)}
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
    </>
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
