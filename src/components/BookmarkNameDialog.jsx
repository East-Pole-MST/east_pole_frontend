import { useId, useState } from 'react';

// Asks for a bookmark name before the bookmark is created. The limit is enforced
// here as well as in the database, because the name is shown in a narrow rail.
export const BOOKMARK_LABEL_MAX_LENGTH = 20;

export default function BookmarkNameDialog({ initialValue = '', onConfirm, onCancel }) {
  const [name, setName] = useState(initialValue);
  const titleId = useId();
  const fieldId = useId();

  function handleSubmit(event) {
    event.preventDefault();
    onConfirm(name.trim().slice(0, BOOKMARK_LABEL_MAX_LENGTH));
  }

  return (
    <div className="import-backdrop">
      <form
        className="import-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={handleSubmit}
      >
        <h2 id={titleId}>Name this bookmark</h2>

        <label className="import-field" htmlFor={fieldId}>
          <span>Bookmark name</span>
          <input
            id={fieldId}
            value={name}
            maxLength={BOOKMARK_LABEL_MAX_LENGTH}
            onChange={(event) => setName(event.target.value)}
            autoFocus
          />
        </label>

        <div className="import-actions">
          <button type="button" className="page-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="page-button import-primary">
            Add bookmark
          </button>
        </div>
      </form>
    </div>
  );
}