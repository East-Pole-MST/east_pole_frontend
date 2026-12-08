import { useEffect, useId, useRef, useState } from 'react';
import { recognizeImage, validateImageFile } from '../services/ocr.js';

// "Read from image": choose an image -> recognize text (OCR) -> review the Markdown -> insert.
// It inserts the text only, never the image itself; "Insert image" does that.
// Nothing reaches the document until the user confirms, and cancelling or any error
// leaves the document untouched. One image at a time.
//
// Props:
//   onInsert(markdown, { replace })  called only after the user confirms
//   onClose()                        called on cancel or after inserting
//   hasContent                       whether the document already has text (enables "Replace")
//   recognize                        injectable for tests; defaults to the OCR service
export default function ImportImageDialog({ onInsert, onClose, hasContent = false, recognize = recognizeImage }) {
  const titleId = useId();
  const previewUrlRef = useRef(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | processing | review | empty | error
  const [message, setMessage] = useState('');
  const [markdown, setMarkdown] = useState('');
  const [uncertain, setUncertain] = useState([]);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  // Free the preview URL when the dialog goes away.
  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    },
    [],
  );

  function handleFileChange(event) {
    const chosen = event.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setMarkdown('');
    setUncertain([]);

    if (!chosen) {
      setFile(null);
      setPreviewUrl(null);
      setStatus('idle');
      setMessage('');
      return;
    }

    const problem = validateImageFile(chosen);
    if (problem) {
      setFile(null);
      setPreviewUrl(null);
      setStatus('error');
      setMessage(problem);
      return;
    }

    setFile(chosen);
    setPreviewUrl(URL.createObjectURL(chosen));
    setStatus('idle');
    setMessage('');
  }

  async function handleRecognize() {
    if (!file || status === 'processing') return; // no duplicate submissions
    setStatus('processing');
    setMessage('');
    try {
      const result = await recognize(file);
      if (result.empty || !result.markdown.trim()) {
        setStatus('empty');
        setMessage('No text was found in that image.');
        return;
      }
      setMarkdown(result.markdown);
      setUncertain(result.uncertain);
      setStatus('review');
    } catch (error) {
      setStatus('error');
      setMessage(error?.message || 'Something went wrong while reading the image. Try again.');
    }
  }

  function confirm(replace) {
    onInsert(markdown, { replace });
    onClose();
  }

  const processing = status === 'processing';

  return (
    <div className="import-backdrop">
      <div className="import-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>Read text from an image</h2>

        <label className="import-field">
          <span>Image (PNG or JPEG, up to 1 MB)</span>
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleFileChange}
            disabled={processing}
          />
        </label>

        {previewUrl && <img className="import-preview" src={previewUrl} alt={`Preview of ${file?.name ?? 'selected image'}`} />}

        {processing && (
          <p role="status" className="import-status">
            Reading the image…
          </p>
        )}
        {status === 'empty' && (
          <p role="status" className="import-status">
            {message}
          </p>
        )}
        {status === 'error' && (
          <p role="alert" className="import-error">
            {message}
          </p>
        )}

        {status === 'review' && (
          <div className="import-review">
            <label className="import-field">
              <span>Recognized text (Markdown). Edit it here before inserting.</span>
              <textarea value={markdown} onChange={(event) => setMarkdown(event.target.value)} rows={10} />
            </label>
            {uncertain.length > 0 && (
              <p className="import-warning" role="status">
                Some lines may be misread: {uncertain.map((segment) => `"${segment.text}"`).join(', ')}
              </p>
            )}
          </div>
        )}

        <div className="import-actions">
          <button type="button" className="page-button" onClick={onClose}>
            Cancel
          </button>
          {status === 'review' ? (
            <>
              {hasContent && (
                <button type="button" className="page-button" onClick={() => confirm(true)} disabled={!markdown.trim()}>
                  Replace document
                </button>
              )}
              <button type="button" className="page-button import-primary" onClick={() => confirm(false)} disabled={!markdown.trim()}>
                {hasContent ? 'Add to end' : 'Insert'}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="page-button import-primary"
              onClick={handleRecognize}
              disabled={!file || processing}
            >
              {status === 'error' && file ? 'Try again' : processing ? 'Reading…' : 'Read text'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
