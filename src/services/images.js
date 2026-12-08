import { supabase } from '../utils/supabase.js';

// The user's own images, in Supabase Storage. The "attachments" bucket is private:
// each user can only upload, list, read and delete files inside a folder named with
// their user id, and the bucket only accepts the image types below, up to 5 MB.
// Images are shown through signed URLs that stop working after an hour.
//
// Background images go in <user id>/backgrounds/, images placed in a document's text
// in <user id>/images/. A document's Markdown refers to an image as
// ![name](upload:<path>), which never expires; the editor swaps it for a signed URL
// when it shows the image.
export const IMAGE_BUCKET = 'attachments';
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const SIGNED_URL_SECONDS = 60 * 60;

export const IMAGE_FOLDERS = { backgrounds: 'backgrounds', document: 'images' };

const bucket = () => supabase.storage.from(IMAGE_BUCKET);
const backgroundsFolder = (userId) => `${userId}/${IMAGE_FOLDERS.backgrounds}`;

/** The lasting reference to an uploaded image, as written in Markdown. */
export const uploadSrc = (path) => `upload:${path}`;

/** The storage path in an upload:<path> reference, or null for any other address. */
export function uploadPath(src) {
  return typeof src === 'string' && src.startsWith('upload:') ? src.slice('upload:'.length) : null;
}

/** Returns a message saying why the file can't be uploaded, or null if it can. */
export function validateImage(file) {
  if (!file) return 'Choose an image first.';
  if (!IMAGE_TYPES.includes(file.type)) return 'Only PNG, JPEG, WebP and GIF images can be uploaded.';
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_IMAGE_BYTES) return 'That image is too large. Use one under 5 MB.';
  return null;
}

// "Beach Photo (2).JPG" -> "beach-photo-2", so the stored name stays readable.
function slug(fileName) {
  const base = fileName.replace(/\.[^.]*$/, '').toLowerCase();
  return base.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'image';
}

function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The name to show for a stored image: "1a2b3c4d-beach-photo.jpg" -> "beach photo". */
export function imageName(path) {
  const file = path.split('/').pop();
  return file.replace(/^[0-9a-f]{8}-/, '').replace(/\.[^.]*$/, '').replace(/-/g, ' ');
}

/** The user's uploaded background images, newest first: [{ path, name }]. */
export async function listImages(userId) {
  const folder = backgroundsFolder(userId);
  const { data, error } = await bucket().list(folder, {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });
  if (error) throw error;
  return data
    .filter((item) => item.id && !item.name.startsWith('.'))
    .map((item) => ({ path: `${folder}/${item.name}`, name: imageName(item.name) }));
}

/**
 * Uploads an image to the user's folder and returns its storage path. `folder` is one
 * of IMAGE_FOLDERS: 'backgrounds' (the default) or 'images'.
 */
export async function uploadImage(userId, file, { folder = IMAGE_FOLDERS.backgrounds } = {}) {
  const problem = validateImage(file);
  if (problem) throw new Error(problem);
  const path = `${userId}/${folder}/${randomId()}-${slug(file.name)}.${EXTENSIONS[file.type]}`;
  const { error } = await bucket().upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

/** Signed URLs for images, as { [path]: url }. Paths that can't be opened are left out. */
export async function getImageUrls(paths) {
  if (paths.length === 0) return {};
  const { data, error } = await bucket().createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (error) throw error;
  return Object.fromEntries(
    data.filter((item) => item.signedUrl && !item.error).map((item) => [item.path, item.signedUrl]),
  );
}

/**
 * The address to show for an image in a document: a signed URL for upload:<path>
 * references, any other address unchanged, or null if the image can't be opened.
 */
export async function resolveImageSrc(src) {
  const path = uploadPath(src);
  if (!path) return src || null;
  const urls = await getImageUrls([path]);
  return urls[path] ?? null;
}

/** Deletes one of the user's images. */
export async function deleteImage(path) {
  const { data, error } = await bucket().remove([path]);
  if (error) throw error;
  if (!data?.length) throw new Error('Image not found');
}
