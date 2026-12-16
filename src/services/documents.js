import { supabase } from '../utils/supabase.js';

// RLS limits every query to the user's own rows.

const SUMMARY_COLUMNS = 'id, title, folder_id, starred_at, created_at';
const DOCUMENT_COLUMNS = 'id, title, content, folder_id, starred_at, background_image, created_at';

// Invalid UUID, e.g. an old /documents/garden-plan link.
const INVALID_TEXT_REPRESENTATION = '22P02';

export class DocumentNotFoundError extends Error {
  constructor(id) {
    super(`Document ${id} doesn't exist or was deleted.`);
    this.name = 'DocumentNotFoundError';
  }
}

export async function listDocuments() {
  const { data, error } = await supabase
    .from('documents')
    .select(SUMMARY_COLUMNS)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data;
}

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

export async function updateDocument(id, changes) {
  const { data, error } = await supabase
    .from('documents')
    .update(changes)
    .eq('id', id)
    .select('id');

  if (error) throw error;
  // PostgREST: an update matching no row isn't an error.
  if (data.length === 0) throw new DocumentNotFoundError(id);
}

export async function deleteDocument(id) {
  const { error } = await supabase.from('documents').delete().eq('id', id);
  if (error) throw error;
}

export async function clearBackground(value) {
  const { error } = await supabase.from('documents').update({ background_image: null }).eq('background_image', value);
  if (error) throw error;
}
