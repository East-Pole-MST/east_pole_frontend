// Arranges the flat folder and document lists from the database into the tree
// the sidebar shows. A "Starred" group comes first, with shortcuts to the
// starred documents in the order they were starred. Then, within each
// folder, subfolders come first, then documents, each in the order they were created.

export const ROOT_NAME = 'My documents';
export const STARRED_NAME = 'Starred';

/** What to show for a document or folder whose name is empty. */
export function displayTitle(title) {
  return title?.trim() || 'Untitled';
}

export function buildTree(folders, documents) {
  const root = { id: 'my-documents', name: ROOT_NAME, type: 'folder', children: [] };

  // Shortcuts only: a starred document also stays in its own folder below.
  const starred = {
    id: 'starred',
    name: STARRED_NAME,
    type: 'starred',
    children: documents
      .filter((document) => document.starred_at)
      .sort((a, b) => a.starred_at.localeCompare(b.starred_at))
      .map((document) => ({
        id: document.id,
        name: displayTitle(document.title),
        type: 'document',
        starred: true,
        shortcut: true,
      })),
  };
  root.children.push(starred);
  const folderNodes = new Map(
    folders.map((folder) => [
      folder.id,
      { id: folder.id, name: displayTitle(folder.name), type: 'folder', children: [] },
    ]),
  );

  for (const folder of folders) {
    const parent = folderNodes.get(folder.parent_id) ?? root;
    parent.children.push(folderNodes.get(folder.id));
  }

  for (const document of documents) {
    const parent = folderNodes.get(document.folder_id) ?? root;
    parent.children.push({
      id: document.id,
      name: displayTitle(document.title),
      type: 'document',
      starred: Boolean(document.starred_at),
    });
  }

  return root;
}

/** "Writing / Drafts" for a folder inside "Writing". */
export function folderPath(folders, folderId) {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const names = [];
  const seen = new Set();
  let current = byId.get(folderId);

  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.unshift(displayTitle(current.name));
    current = byId.get(current.parent_id);
  }

  return names.join(' / ');
}

/** A folder and every folder inside it, at any depth. */
export function folderAndDescendantIds(folders, folderId) {
  const ids = new Set([folderId]);
  let added = true;

  while (added) {
    added = false;
    for (const folder of folders) {
      if (ids.has(folder.parent_id) && !ids.has(folder.id)) {
        ids.add(folder.id);
        added = true;
      }
    }
  }

  return ids;
}

/**
 * Choices for a "move to" menu: the top level (value '') and every folder by
 * path, sorted by path. Pass excludeId to leave out a folder and its subfolders,
 * which a folder can't be moved into.
 */
export function folderOptions(folders, excludeId = null) {
  const excluded = excludeId ? folderAndDescendantIds(folders, excludeId) : new Set();

  const choices = folders
    .filter((folder) => !excluded.has(folder.id))
    .map((folder) => ({ value: folder.id, label: folderPath(folders, folder.id) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return [{ value: '', label: ROOT_NAME }, ...choices];
}
