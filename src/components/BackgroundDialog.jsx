import { useEffect, useId, useRef, useState } from 'react';
import { STOCK_BACKGROUNDS, stockBackground, uploadBackground } from '../documents/backgrounds.js';
import { deleteImage, getImageUrls, IMAGE_TYPES, listImages, uploadImage, validateImage } from '../services/images.js';

// Picks a document's background: none, one of the example photos, or one of the
// user's own images. Choosing (or uploading) applies it and closes the dialog.
//
// Props:
//   userId                  the signed-in user, whose images are listed
//   current                 the document's background value (see documents/backgrounds.js)
//   onChoose(value)         value is "stock:<id>", "upload:<path>" or null
//   onImageDeleted(value)   after one of the user's images is deleted
//   onClose()
export default function BackgroundDialog({ userId, current, onChoose, onImageDeleted, onClose }) {
  const titleId = useId();
  const examplesId = useId();
  const yoursId = useId();
  const dialogRef = useRef(null);
  const [images, setImages] = useState([]); // [{ path, name, url }]
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [reloadCount, setReloadCount] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    listImages(userId)
      .then(async (listed) => {
        const urls = await getImageUrls(listed.map((image) => image.path));
        if (cancelled) return;
        setImages(listed.map((image) => ({ ...image, url: urls[image.path] ?? null })));
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadCount]);

  function choose(value) {
    onChoose(value);
    onClose();
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const invalid = validateImage(file);
    if (invalid) {
      setProblem(invalid);
      return;
    }

    setProblem(null);
    setUploading(true);
    try {
      const path = await uploadImage(userId, file);
      choose(uploadBackground(path));
    } catch {
      setProblem("Couldn't upload that image. Check your connection and try again.");
      setUploading(false);
    }
  }

  async function handleDelete(image) {
    if (!window.confirm(`Delete "${image.name}"? Documents that use it go back to no background.`)) return;

    setDeleting(image.path);
    setProblem(null);
    try {
      await deleteImage(image.path);
      setImages((current) => current.filter((item) => item.path !== image.path));
      await onImageDeleted?.(uploadBackground(image.path));
    } catch {
      setProblem("Couldn't delete that image. Try again.");
    } finally {
      setDeleting(null);
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    }
  }

  return (
    <div className="import-backdrop" onKeyDown={handleKeyDown}>
      <div
        ref={dialogRef}
        className="import-dialog background-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="background-dialog-header">
          <h2 id={titleId}>Background</h2>
          <button type="button" className="page-button" onClick={onClose}>
            Close
          </button>
        </div>

        <button type="button" className="background-none" aria-pressed={!current} onClick={() => choose(null)}>
          No background
        </button>

        <section aria-labelledby={examplesId}>
          <h3 id={examplesId}>Examples</h3>
          <ul className="background-grid">
            {STOCK_BACKGROUNDS.map((image) => {
              const value = stockBackground(image.id);
              return (
                <li key={image.id}>
                  <button
                    type="button"
                    className="background-option"
                    aria-pressed={current === value}
                    title={`Photo by ${image.author} on Unsplash`}
                    onClick={() => choose(value)}
                  >
                    <img src={image.thumb} alt="" />
                    <span>{image.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="background-hint">
            Example photos from{' '}
            <a href="https://unsplash.com" target="_blank" rel="noreferrer">
              Unsplash
            </a>
            .
          </p>
        </section>

        <section aria-labelledby={yoursId}>
          <h3 id={yoursId}>Your images</h3>
          <label className={uploading ? 'page-button background-upload busy' : 'page-button background-upload'}>
            {uploading ? 'Uploading…' : 'Upload an image'}
            <input
              className="visually-hidden"
              type="file"
              accept={IMAGE_TYPES.join(',')}
              onChange={handleUpload}
              disabled={uploading}
            />
          </label>
          <p className="background-hint">PNG, JPEG, WebP or GIF, up to 5 MB. Only you can see your images.</p>
          {problem && (
            <p role="alert" className="import-error">
              {problem}
            </p>
          )}
          {status === 'loading' && (
            <p role="status" className="import-status">
              Loading your images…
            </p>
          )}
          {status === 'error' && (
            <p role="alert" className="import-error">
              Couldn&apos;t load your images.{' '}
              <button type="button" className="sidebar-link-button" onClick={() => setReloadCount((count) => count + 1)}>
                Try again
              </button>
            </p>
          )}
          {status === 'ready' && images.length === 0 && (
            <p className="background-hint">Images you upload appear here.</p>
          )}
          {images.length > 0 && (
            <ul className="background-grid">
              {images.map((image) => {
                const value = uploadBackground(image.path);
                return (
                  <li key={image.path} className="background-item">
                    <button
                      type="button"
                      className="background-option"
                      aria-pressed={current === value}
                      onClick={() => choose(value)}
                    >
                      {image.url ? <img src={image.url} alt="" /> : <span className="background-missing" />}
                      <span>{image.name}</span>
                    </button>
                    <button
                      type="button"
                      className="background-delete"
                      aria-label={`Delete ${image.name}`}
                      disabled={deleting === image.path}
                      onClick={() => handleDelete(image)}
                    >
                      Delete
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
