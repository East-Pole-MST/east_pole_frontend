import { supabase } from '../utils/supabase.js';

const FOLDER_COLUMNS = 'id, name, parent_id, created_at';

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

/** The database refuses to put a folder inside itself. */
export async function updateFolder(id, changes) {
  const { data, error } = await supabase.from('folders').update(changes).eq('id', id).select('id');

  if (error) throw error;
  if (data.length === 0) throw new Error(`Folder ${id} doesn't exist or was deleted.`);
}

export async function deleteFolder(id) {
  const { error } = await supabase.rpc('delete_folder', { target_folder_id: id });
  if (error) throw error;
}
