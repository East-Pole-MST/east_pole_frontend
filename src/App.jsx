import { useEffect, useState } from 'react';
import Editor from './Editor';

const STORAGE_KEY = 'east-pole-draft';

const DEFAULT_DOCUMENT = {
  title: 'A place to begin',
  body: '<p>Good writing rarely arrives in one session.</p><p>Remember to pace yourself!</p>',
};

function readDraft() {
  try {
    const savedDraft = localStorage.getItem(STORAGE_KEY);

    return savedDraft
      ? { ...DEFAULT_DOCUMENT, ...JSON.parse(savedDraft) }
      : DEFAULT_DOCUMENT;
  } catch {
    return DEFAULT_DOCUMENT;
  }
}

function App() {
  const [draft, setDraft] = useState(readDraft);
  const [plainText, setPlainText] = useState('');
  const [editorKey, setEditorKey] = useState(0);

  // Save the current document on this device.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // The browser may block local storage or run out of space.
    }
  }, [draft]);

  // Count words in the editor's plain-text content.
  const words = plainText.trim()
    ? plainText.trim().split(/\s+/).length
    : 0;

  function updateTitle(event) {
    setDraft((current) => ({
      ...current,
      title: event.target.value,
    }));
  }

  function updateBody(html, text) {
    setDraft((current) => ({
      ...current,
      body: html,
    }));

    setPlainText(text);
  }

  function startNewDocument() {
    setDraft({
      title: 'Untitled',
      body: '<p></p>',
    });

    setPlainText('');
    setEditorKey((key) => key + 1);
  }

  function downloadDocument() {
    const content = `${draft.title}\n\n${plainText}`;
    const file = new Blob([content], {
      type: 'text/plain;charset=utf-8',
    });

    const url = URL.createObjectURL(file);
    const link = window.document.createElement('a');

    link.href = url;
    link.download = `${draft.title.trim() || 'untitled'}.txt`;
    link.click();

    URL.revokeObjectURL(url);
  }

  return (
    <main className="desk">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="East Pole home">
          <span className="wordmark-mark" aria-hidden="true">
            E
          </span>
          <span>east pole</span>
        </a>

        <div className="save-state" role="status">
          <span className="save-dot" aria-hidden="true" />
          Saved on this device
        </div>

        <button
          className="new-button"
          type="button"
          onClick={startNewDocument}
        >
          <span aria-hidden="true">+</span> New document
        </button>
      </header>

      <section className="workspace" aria-label="Writing workspace">
        <aside className="rail" aria-label="Document details">
          <div className="rail-section">
            <span className="rail-label">Your desk</span>
            <span className="rail-current">
              <span className="document-icon" aria-hidden="true" />
              Current draft
            </span>
          </div>

          <div className="rail-note">
            <span className="note-rule" />
            <p>
              Make room for the thought before you know where it leads.
            </p>
          </div>
        </aside>

        <article className="paper">
          <div className="paper-toolbar">
            <span className="document-kind">Current draft</span>

            <button
              className="download-button"
              type="button"
              onClick={downloadDocument}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
              >
                <path
                  d="M10 2.75v9m0 0 3.25-3.25M10 11.75 6.75 8.5M3.75 13.5v2.75h12.5V13.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Download
            </button>
          </div>

          <label className="visually-hidden" htmlFor="document-title">
            Document title
          </label>

          <input
            className="title-input"
            id="document-title"
            value={draft.title}
            onChange={updateTitle}
            placeholder="Untitled"
          />

          <Editor
            key={editorKey}
            content={draft.body}
            onChange={updateBody}
          />

          <footer className="paper-footer">
            <span>
              {words} {words === 1 ? 'word' : 'words'}
            </span>
            <span>Rich text</span>
          </footer>
        </article>
      </section>
    </main>
  );
}

export default App;
