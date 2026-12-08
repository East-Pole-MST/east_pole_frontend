import { supabase } from '../utils/supabase.js';

// Reads and writes rows in the `folders` table (defined in east_pole_backend's
// migrations). As with documents, Row-Level Security limits every query to the
// signed-in user's own folders.

const FOLDER_COLUMNS = 'id, name, parent_id, created_at';

/** All the user's folders, oldest first. The caller arranges them into a tree. */
export async function listFolders() {
  const { data, error } = await supabase
    .from('folders')
    .select(FOLDER_COLUMNS)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data;
}

export async function createFolder(ownerId, { name = 'New folder', parentId = null } = {}) {
  const { data, error } = await supabase
    .from('folders')
    .insert({ owner_id: ownerId, name, parent_id: parentId })
    .select(FOLDER_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

/** Saves any of { name, parent_id }. The database refuses to put a folder inside itself. */
export async function updateFolder(id, changes) {
  const { data, error } = await supabase.from('folders').update(changes).eq('id', id).select('id');

  if (error) throw error;
  if (data.length === 0) throw new Error(`Folder ${id} doesn't exist or was deleted.`);
}

/**
 * Deletes a folder. Its documents and subfolders move up into the folder that
 * contained it (the delete_folder database function does this in one step).
 */
export async function deleteFolder(id) {
  const { error } = await supabase.rpc('delete_folder', { target_folder_id: id });
  if (error) throw error;
}
