import { supabase } from '../utils/supabase.js';

// Private bucket: per-user folders, images up to 5 MB, signed URLs last an hour.
export const IMAGE_BUCKET = 'attachments';
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const SIGNED_URL_SECONDS = 60 * 60;

export const IMAGE_FOLDERS = { backgrounds: 'backgrounds', document: 'images' };

const bucket = () => supabase.storage.from(IMAGE_BUCKET);
const backgroundsFolder = (userId) => `${userId}/${IMAGE_FOLDERS.backgrounds}`;

export const uploadSrc = (path) => `upload:${path}`;

export function uploadPath(src) {
  return typeof src === 'string' && src.startsWith('upload:') ? src.slice('upload:'.length) : null;
}

export function validateImage(file) {
  if (!file) return 'Choose an image first.';
  if (!IMAGE_TYPES.includes(file.type)) return 'Only PNG, JPEG, WebP and GIF images can be uploaded.';
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_IMAGE_BYTES) return 'That image is too large. Use one under 5 MB.';
  return null;
}

function slug(fileName) {
  const base = fileName.replace(/\.[^.]*$/, '').toLowerCase();
  return base.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'image';
}

function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function imageName(path) {
  const file = path.split('/').pop();
  return file.replace(/^[0-9a-f]{8}-/, '').replace(/\.[^.]*$/, '').replace(/-/g, ' ');
}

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

export async function uploadImage(userId, file, { folder = IMAGE_FOLDERS.backgrounds } = {}) {
  const problem = validateImage(file);
  if (problem) throw new Error(problem);
  const path = `${userId}/${folder}/${randomId()}-${slug(file.name)}.${EXTENSIONS[file.type]}`;
  const { error } = await bucket().upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export async function getImageUrls(paths) {
  if (paths.length === 0) return {};
  const { data, error } = await bucket().createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (error) throw error;
  return Object.fromEntries(
    data.filter((item) => item.signedUrl && !item.error).map((item) => [item.path, item.signedUrl]),
  );
}

export async function resolveImageSrc(src) {
  const path = uploadPath(src);
  if (!path) return src || null;
  const urls = await getImageUrls([path]);
  return urls[path] ?? null;
}

export async function deleteImage(path) {
  const { data, error } = await bucket().remove([path]);
  if (error) throw error;
  if (!data?.length) throw new Error('Image not found');
}
