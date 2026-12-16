import { supabase } from '../utils/supabase.js';

// RLS limits every query to the user's own rows.

const BOOKMARK_COLUMNS = 'id, document_id, anchor_offset, anchor_text, anchor_prefix, label, created_at';

export async function listBookmarks(documentId) {
  const { data, error } = await supabase
    .from('bookmarks')
    .select(BOOKMARK_COLUMNS)
    .eq('document_id', documentId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data;
}

export async function createBookmark(
  ownerId,
  documentId,
  { anchorOffset = 0, anchorText = '', anchorPrefix = '', label = '' } = {},
) {
  const { data, error } = await supabase
    .from('bookmarks')
    .insert({
      owner_id: ownerId,
      document_id: documentId,
      anchor_offset: anchorOffset,
      anchor_text: anchorText,
      anchor_prefix: anchorPrefix,
      label,
    })
    .select(BOOKMARK_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

export async function renameBookmark(id, label) {
  const { data, error } = await supabase
    .from('bookmarks')
    .update({ label })
    .eq('id', id)
    .select('id');

  if (error) throw error;
  if (data.length === 0) throw new Error('That bookmark no longer exists.');
}

export async function deleteBookmark(id) {
  const { error } = await supabase.from('bookmarks').delete().eq('id', id);
  if (error) throw error;
}