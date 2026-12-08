// The column of bookmark buttons beside the page. It is locked in place: only the
// document body scrolls. The boxes are filled on purpose, so their labels stay
// readable whatever the page backdrop becomes.
export default function BookmarkRail({ bookmarks, onJump, onDelete, unavailable = false }) {
  return (
    <nav className="bookmark-rail" aria-label="Bookmarks">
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