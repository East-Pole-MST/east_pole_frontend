import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('../utils/supabase.js', () => ({ supabase: { functions: { invoke } } }));

import { OcrError, recognizeImage, validateImageFile } from './ocr.js';

function imageFile({ type = 'image/png', size = 100, name = 'note.png' } = {}) {
  return new File([new Uint8Array(size)], name, { type });
}

function httpError(code, status = 400) {
  return {
    name: 'FunctionsHttpError',
    context: new Response(JSON.stringify({ error: { code, message: 'x' } }), { status }),
  };
}

beforeEach(() => invoke.mockReset());

describe('validateImageFile', () => {
  it('accepts PNG and JPEG under the limit', () => {
    expect(validateImageFile(imageFile())).toBeNull();
    expect(validateImageFile(imageFile({ type: 'image/jpeg', name: 'a.jpg' }))).toBeNull();
  });

  it('rejects other types, empty files and oversized files', () => {
    expect(validateImageFile(imageFile({ type: 'image/gif' }))).toMatch(/PNG and JPEG/);
    expect(validateImageFile(imageFile({ size: 0 }))).toMatch(/empty/);
    expect(validateImageFile(imageFile({ size: 1_000_001 }))).toMatch(/too large/);
    expect(validateImageFile(null)).toMatch(/Choose an image/);
  });
});

describe('recognizeImage', () => {
  it('sends the image as multipart form data to the ocr function', async () => {
    invoke.mockResolvedValue({
      data: { markdown: '# Hi', text: 'Hi', empty: false, warnings: [], uncertain: [] },
      error: null,
    });

    const result = await recognizeImage(imageFile());

    expect(result).toEqual({ markdown: '# Hi', text: 'Hi', empty: false, warnings: [], uncertain: [] });
    const [name, options] = invoke.mock.calls[0];
    expect(name).toBe('ocr');
    expect(options.body).toBeInstanceOf(FormData);
    expect(options.body.get('image')).toBeInstanceOf(File);
    expect(options.body.get('language')).toBe('eng');
  });

  it('does not call the server for an invalid file', async () => {
    await expect(recognizeImage(imageFile({ type: 'image/gif' }))).rejects.toMatchObject({ code: 'invalid_file' });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('turns backend error codes into friendly messages', async () => {
    invoke.mockResolvedValue({ data: null, error: httpError('provider_timeout', 504) });
    const error = await recognizeImage(imageFile()).catch((e) => e);
    expect(error).toBeInstanceOf(OcrError);
    expect(error.code).toBe('provider_timeout');
    expect(error.message).toMatch(/too long/);
  });

  it('reports a network failure', async () => {
    invoke.mockResolvedValue({ data: null, error: { name: 'FunctionsFetchError' } });
    await expect(recognizeImage(imageFile())).rejects.toMatchObject({ code: 'network_error' });
  });

  it('falls back to a generic message for unknown failures and bad bodies', async () => {
    invoke.mockResolvedValue({ data: null, error: { name: 'Other' } });
    await expect(recognizeImage(imageFile())).rejects.toMatchObject({ code: 'unknown' });

    invoke.mockResolvedValue({ data: { nope: true }, error: null });
    await expect(recognizeImage(imageFile())).rejects.toMatchObject({ code: 'bad_response' });
  });
});
