import { supabase } from '../utils/supabase.js';

// Reads and writes rows in the `documents` table (defined in east_pole_backend's
// migrations). Row-Level Security limits every query to the signed-in user's own
// documents, so these functions never filter by owner themselves.
//
// Each function returns plain data or throws the Supabase error.

const SUMMARY_COLUMNS = 'id, title, folder_id, bookmarked_at, created_at';
const DOCUMENT_COLUMNS = 'id, title, content, folder_id, bookmarked_at, background_image, created_at';

// Postgres: a value that isn't a valid UUID, such as an old link like /documents/garden-plan
const INVALID_TEXT_REPRESENTATION = '22P02';

export class DocumentNotFoundError extends Error {
  constructor(id) {
    super(`Document ${id} doesn't exist or was deleted.`);
    this.name = 'DocumentNotFoundError';
  }
}

/** Titles of all the user's documents, oldest first, for the sidebar. */
export async function listDocuments() {
  const { data, error } = await supabase
    .from('documents')
    .select(SUMMARY_COLUMNS)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data;
}

/** One document with its content, or null if it doesn't exist (or isn't the user's). */
export async function getDocument(id) {
  const { data, error } = await supabase
    .from('documents')
    .select(DOCUMENT_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error?.code === INVALID_TEXT_REPRESENTATION) return null;
  if (error) throw error;
  return data;
}

export async function createDocument(ownerId, { title = 'Untitled', content = '', folderId = null } = {}) {
  const { data, error } = await supabase
    .from('documents')
    .insert({ owner_id: ownerId, title, content, folder_id: folderId })
    .select(DOCUMENT_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

/** Saves any of { title, content, folder_id, bookmarked_at, background_image }. Throws DocumentNotFoundError if the row is gone. */
export async function updateDocument(id, changes) {
  const { data, error } = await supabase
    .from('documents')
    .update(changes)
    .eq('id', id)
    .select('id');

  if (error) throw error;
  // An update that matches no row isn't an error in PostgREST; it just changes nothing.
  if (data.length === 0) throw new DocumentNotFoundError(id);
}

export async function deleteDocument(id) {
  const { error } = await supabase.from('documents').delete().eq('id', id);
  if (error) throw error;
}

/** Takes a background off every document that uses it, for example after its image is deleted. */
export async function clearBackground(value) {
  const { error } = await supabase.from('documents').update({ background_image: null }).eq('background_image', value);
  if (error) throw error;
}
