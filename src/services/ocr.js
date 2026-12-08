import { supabase } from '../utils/supabase.js';

// Client for the `ocr` Supabase Edge Function (east_pole_backend, tickets #5 and #6).
// The function authenticates the signed-in user's session token, which supabase-js
// attaches automatically. The OCR provider key lives only on the server.

// Mirror of the backend limits (OCR_MAX_BYTES). The server enforces them again.
export const OCR_MAX_BYTES = 1_000_000;
export const OCR_ACCEPTED_TYPES = ['image/png', 'image/jpeg'];

export class OcrError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'OcrError';
    this.code = code;
  }
}

const ERROR_MESSAGES = {
  unsupported_image_type: 'Only PNG and JPEG images can be imported.',
  image_too_large: 'That image is too large. Use one under 1 MB.',
  image_dimensions_too_large: 'That image has too many pixels. Use a smaller one.',
  corrupt_image: 'That image file looks damaged. Try another one.',
  empty_file: 'That file is empty.',
  unauthorized: 'Your session has expired. Sign in again and retry.',
  ocr_not_configured: 'Text recognition is not set up on the server yet.',
  provider_timeout: 'Text recognition took too long. Try again.',
  provider_unavailable: 'Text recognition is unavailable right now. Try again later.',
  provider_error: 'Text recognition failed. Try again later.',
};
const FALLBACK_MESSAGE = 'Something went wrong while reading the image. Try again.';

/** Returns an error message if the file can't be imported, otherwise null. */
export function validateImageFile(file) {
  if (!file) return 'Choose an image first.';
  if (!OCR_ACCEPTED_TYPES.includes(file.type)) return ERROR_MESSAGES.unsupported_image_type;
  if (file.size === 0) return ERROR_MESSAGES.empty_file;
  if (file.size > OCR_MAX_BYTES) return ERROR_MESSAGES.image_too_large;
  return null;
}

async function toOcrError(error) {
  let code = 'unknown';
  // supabase-js puts the failed Response on error.context for non-2xx replies.
  const response = error?.context;
  if (response && typeof response.json === 'function') {
    try {
      const body = await response.json();
      code = body?.error?.code ?? code;
    } catch {
      // Unreadable body: fall back to the generic message below.
    }
  } else if (error?.name === 'FunctionsFetchError') {
    code = 'network_error';
  }
  const message = code === 'network_error'
    ? 'Could not reach the server. Check your connection and try again.'
    : ERROR_MESSAGES[code] ?? FALLBACK_MESSAGE;
  return new OcrError(code, message);
}

/**
 * Sends one image to the OCR function.
 * Resolves to { markdown, text, empty, warnings, uncertain } or throws OcrError.
 */
export async function recognizeImage(file, { language = 'eng' } = {}) {
  const invalid = validateImageFile(file);
  if (invalid) throw new OcrError('invalid_file', invalid);

  const form = new FormData();
  form.append('image', file);
  form.append('language', language);

  const { data, error } = await supabase.functions.invoke('ocr', { body: form });
  if (error) throw await toOcrError(error);
  if (!data || typeof data.markdown !== 'string') throw new OcrError('bad_response', FALLBACK_MESSAGE);

  return {
    markdown: data.markdown,
    text: data.text ?? '',
    empty: Boolean(data.empty),
    warnings: data.warnings ?? [],
    uncertain: data.uncertain ?? [],
  };
}
