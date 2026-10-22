import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, Route, Routes } from 'react-router-dom';

const STORAGE_KEY = 'east-pole-draft';
const DEFAULT_DOCUMENT = {
  title: 'A place to begin',
  body: 'Good writing rarely arrives all at once.\n\nStart with the sentence you have. Follow it somewhere unexpected. Leave the rest for later.',
};

function readDraft() {
  try {
    const savedDraft = localStorage.getItem(STORAGE_KEY);
    return savedDraft ? { ...DEFAULT_DOCUMENT, ...JSON.parse(savedDraft) } : DEFAULT_DOCUMENT;
  } catch {
    return DEFAULT_DOCUMENT;
  }
}

function AppLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <Link className="sidebar-brand" to="/" aria-label="East Pole home">
          <span className="wordmark-mark" aria-hidden="true">E</span>
          <span>east pole</span>
        </Link>
        <nav className="directory-nav" aria-label="Directory tree">
          <ul className="directory-tree">
            <li>
              <details open>
                <summary>Workspace</summary>
                <ul>
                  <li><NavLink to="/" end>Writing desk</NavLink></li>
                  <li><NavLink to="/documents">Documents</NavLink></li>
                  <li><NavLink to="/settings">Settings</NavLink></li>
                </ul>
              </details>
            </li>
          </ul>
        </nav>
      </aside>
      <main className="route-content">
        <Outlet />
      </main>
    </div>
  );
}

function WriterPage() {
  const [document, setDocument] = useState(readDraft);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(document));
  }, [document]);

  const words = document.body.trim() ? document.body.trim().split(/\s+/).length : 0;

  function updateDocument(field, value) {
    setDocument((currentDocument) => ({ ...currentDocument, [field]: value }));
  }

  function startNewDocument() {
    setDocument({ title: 'Untitled', body: '' });
  }

  function downloadDocument() {
    const content = `${document.title}\n\n${document.body}`;
    const file = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = `${document.title.trim() || 'untitled'}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="desk">
      <header className="topbar">
        <div className="save-state" role="status">
          <span className="save-dot" aria-hidden="true" />
          Saved on this device
        </div>
        <button className="new-button" type="button" onClick={startNewDocument}>
          <span aria-hidden="true">+</span> New document
        </button>
      </header>

      <section className="workspace" aria-label="Writing workspace">
        <aside className="rail" aria-label="Document details">
          <div className="rail-section">
            <span className="rail-label">Your desk</span>
            <span className="rail-current"><span className="document-icon" aria-hidden="true" />Current draft</span>
          </div>
          <div className="rail-note">
            <span className="note-rule" />
            <p>Make room for the thought before you know where it leads.</p>
          </div>
        </aside>

        <article className="paper">
          <div className="paper-toolbar">
            <span className="document-kind">Untitled draft</span>
            <button className="download-button" type="button" onClick={downloadDocument}>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="M10 2.75v9m0 0 3.25-3.25M10 11.75 6.75 8.5M3.75 13.5v2.75h12.5V13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Download
            </button>
          </div>

          <label className="visually-hidden" htmlFor="document-title">Document title</label>
          <input
            className="title-input"
            id="document-title"
            value={document.title}
            onChange={(event) => updateDocument('title', event.target.value)}
            placeholder="Untitled"
          />
          <label className="visually-hidden" htmlFor="document-body">Document text</label>
          <textarea
            className="body-input"
            id="document-body"
            value={document.body}
            onChange={(event) => updateDocument('body', event.target.value)}
            placeholder="Start writing..."
            spellCheck="true"
          />

          <footer className="paper-footer">
            <span>{words} {words === 1 ? 'word' : 'words'}</span>
            <span>Plain text</span>
          </footer>
        </article>
      </section>
    </div>
  );
}

function DocumentsPage() {
  return (
    <section className="simple-page">
      <h1>Documents</h1>
      <p>Your saved draft is available on the Writing desk.</p>
    </section>
  );
}

function SettingsPage() {
  return (
    <section className="simple-page">
      <h1>Settings</h1>
      <p>Writing preferences will appear here.</p>
    </section>
  );
}

function NotFoundPage() {
  return (
    <section className="simple-page">
      <h1>Page not found</h1>
      <p>Choose a page from the sidebar to continue.</p>
    </section>
  );
}

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<WriterPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
