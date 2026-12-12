import { useId } from 'react';

function BookmarkIcon() {
  return (
    <svg className="bookmark-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path
        d="M4.25 1.5h7.5c.41 0 .75.34.75.75v12.1a.4.4 0 0 1-.65.31L8 11.6l-3.85 3.06a.4.4 0 0 1-.65-.31V2.25c0-.41.34-.75.75-.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function BookmarkRail({ bookmarks, onJump, onDelete, unavailable = false }) {
  const headingId = useId();

  return (
    <nav className="bookmark-rail" aria-labelledby={headingId}>
      <h2 id={headingId} className="bookmark-rail-heading">
        <BookmarkIcon />
        Bookmarks
      </h2>

      {unavailable && <p className="bookmark-rail-empty">Bookmarks are unavailable.</p>}

      {!unavailable && bookmarks.length === 0 && (
        <p className="bookmark-rail-empty">
          No bookmarks yet. Use <strong>Bookmark</strong> above to mark this spot.
        </p>
      )}

      {bookmarks.length > 0 && (
        <ul className="bookmark-list">
          {bookmarks.map((bookmark) => (
            <li key={bookmark.id} className="bookmark-card">
              <button
                type="button"
                className="bookmark-jump"
                onClick={() => onJump(bookmark)}
                title={bookmark.label || 'Bookmark'}
              >
                <span className="bookmark-swatch" aria-hidden="true" />
                <span className="bookmark-label">{bookmark.label || 'Bookmark'}</span>
              </button>
              <button
                type="button"
                className="bookmark-remove"
                onClick={() => onDelete(bookmark)}
                aria-label={`Delete bookmark ${bookmark.label || 'Bookmark'}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}