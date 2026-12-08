import { useRef, useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ImportImageDialog from './ImportImageDialog.jsx';
import MarkdownCanvas from './markdownCanvas.jsx';

// The dialog imports the OCR service, which imports the Supabase client. Stub it so the
// tests run without a .env file (as in CI); `recognize` is injected in each test.
vi.mock('../utils/supabase.js', () => ({ supabase: { functions: { invoke: vi.fn() } } }));

// Mocked OCR results; no network and no Supabase.
const RESULT = { markdown: '# Meeting Notes\n\nBuy milk', text: 'x', empty: false, warnings: [], uncertain: [] };

function png(name = 'note.png') {
  return new File([new Uint8Array(100)], name, { type: 'image/png' });
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
  // jsdom has no layout; ProseMirror asks for rectangles when it scrolls the cursor into view.
  const emptyRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: function* () {} });
  const emptyRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
  Range.prototype.getClientRects = emptyRects;
  Range.prototype.getBoundingClientRect = emptyRect;
  Element.prototype.getClientRects = emptyRects;
});

// Text inside the editor only (the harness also prints the saved Markdown in an <output>).
const inEditor = () => within(document.querySelector('.markdown-canvas'));

afterEach(() => cleanup());

function chooseFile(file) {
  fireEvent.change(screen.getByLabelText(/Image \(PNG or JPEG/), { target: { files: [file] } });
}

// The dialog wired to a real editor, like DocumentDetailsPage does.
function Harness({ recognize, initial = '' }) {
  const canvasRef = useRef(null);
  const [open, setOpen] = useState(true);
  const [saved, setSaved] = useState(initial);
  return (
    <div>
      <MarkdownCanvas ref={canvasRef} content={initial} onChange={setSaved} />
      <output data-testid="saved">{saved}</output>
      {open && (
        <ImportImageDialog
          hasContent={saved.trim() !== ''}
          recognize={recognize}
          onInsert={(markdown, options) => canvasRef.current.insertMarkdown(markdown, options)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

describe('ImportImageDialog', () => {
  it('shows a preview after choosing a PNG and keeps Read text disabled until then', () => {
    render(<ImportImageDialog onInsert={vi.fn()} onClose={vi.fn()} recognize={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Read text' }).disabled).toBe(true);

    chooseFile(png());

    expect(screen.getByAltText('Preview of note.png')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Read text' }).disabled).toBe(false);
  });

  it('rejects an unsupported file type without calling OCR', () => {
    const recognize = vi.fn();
    render(<ImportImageDialog onInsert={vi.fn()} onClose={vi.fn()} recognize={recognize} />);

    chooseFile(new File([new Uint8Array(10)], 'a.gif', { type: 'image/gif' }));

    expect(screen.getByRole('alert').textContent).toMatch(/PNG and JPEG/);
    expect(screen.getByRole('button', { name: 'Read text' }).disabled).toBe(true);
    expect(recognize).not.toHaveBeenCalled();
  });

  it('shows processing, blocks duplicate submits, then shows the Markdown for review', async () => {
    let resolve;
    const recognize = vi.fn(() => new Promise((r) => { resolve = r; }));
    render(<ImportImageDialog onInsert={vi.fn()} onClose={vi.fn()} recognize={recognize} />);
    chooseFile(png());

    fireEvent.click(screen.getByRole('button', { name: 'Read text' }));
    expect(screen.getByRole('status').textContent).toMatch(/Reading the image/);
    fireEvent.click(screen.getByRole('button', { name: 'Reading…' }));
    expect(recognize).toHaveBeenCalledTimes(1);

    resolve(RESULT);
    const textarea = await screen.findByLabelText(/Recognized text/);
    expect(textarea.value).toBe(RESULT.markdown);
  });

  it('shows a no-text message when nothing was recognized', async () => {
    const recognize = vi.fn().mockResolvedValue({ ...RESULT, markdown: '', empty: true });
    render(<ImportImageDialog onInsert={vi.fn()} onClose={vi.fn()} recognize={recognize} />);
    chooseFile(png());
    fireEvent.click(screen.getByRole('button', { name: 'Read text' }));

    expect(await screen.findByText(/No text was found/)).toBeTruthy();
  });

  it('shows an error and lets the user retry', async () => {
    const recognize = vi
      .fn()
      .mockRejectedValueOnce(new Error('Text recognition took too long. Try again.'))
      .mockResolvedValueOnce(RESULT);
    render(<ImportImageDialog onInsert={vi.fn()} onClose={vi.fn()} recognize={recognize} />);
    chooseFile(png());
    fireEvent.click(screen.getByRole('button', { name: 'Read text' }));

    expect((await screen.findByRole('alert')).textContent).toMatch(/too long/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByLabelText(/Recognized text/)).toBeTruthy();
    expect(recognize).toHaveBeenCalledTimes(2);
  });

  it('lists lines that may be misread', async () => {
    const recognize = vi.fn().mockResolvedValue({ ...RESULT, uncertain: [{ text: 'fuzzy', confidence: 0.3 }] });
    render(<ImportImageDialog onInsert={vi.fn()} onClose={vi.fn()} recognize={recognize} />);
    chooseFile(png());
    fireEvent.click(screen.getByRole('button', { name: 'Read text' }));

    expect((await screen.findByText(/may be misread/)).textContent).toMatch(/fuzzy/);
  });

  it('cancel closes without inserting anything', async () => {
    const onInsert = vi.fn();
    const onClose = vi.fn();
    const recognize = vi.fn().mockResolvedValue(RESULT);
    render(<ImportImageDialog onInsert={onInsert} onClose={onClose} recognize={recognize} />);
    chooseFile(png());
    fireEvent.click(screen.getByRole('button', { name: 'Read text' }));
    await screen.findByLabelText(/Recognized text/);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onInsert).not.toHaveBeenCalled();
  });
});

describe('import into the editor', () => {
  async function runImport() {
    chooseFile(png());
    fireEvent.click(screen.getByRole('button', { name: 'Read text' }));
    await screen.findByLabelText(/Recognized text/);
  }

  it('inserts into an empty document as parsed Markdown', async () => {
    render(<Harness recognize={vi.fn().mockResolvedValue(RESULT)} />);
    await runImport();

    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Meeting Notes' })).toBeTruthy());
    expect(inEditor().getByText('Buy milk')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('appends after existing content without changing it', async () => {
    render(<Harness initial={'My own words'} recognize={vi.fn().mockResolvedValue(RESULT)} />);
    await runImport();

    fireEvent.click(screen.getByRole('button', { name: 'Add to end' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Meeting Notes' })).toBeTruthy());
    expect(inEditor().getByText('My own words')).toBeTruthy();
    const saved = screen.getByTestId('saved').textContent;
    expect(saved.indexOf('My own words')).toBeLessThan(saved.indexOf('Meeting Notes'));
  });

  it('replaces the document only when the user chooses Replace', async () => {
    render(<Harness initial={'Old text'} recognize={vi.fn().mockResolvedValue(RESULT)} />);
    await runImport();

    fireEvent.click(screen.getByRole('button', { name: 'Replace document' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Meeting Notes' })).toBeTruthy());
    expect(inEditor().queryByText('Old text')).toBeNull();
  });

  it('leaves the document unchanged on cancel and on error', async () => {
    const recognize = vi.fn().mockRejectedValue(new Error('Text recognition failed. Try again later.'));
    render(<Harness initial={'Keep me'} recognize={recognize} />);
    chooseFile(png());
    fireEvent.click(screen.getByRole('button', { name: 'Read text' }));
    await screen.findByRole('alert');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(inEditor().getByText('Keep me')).toBeTruthy();
    expect(screen.getByTestId('saved').textContent).toBe('Keep me');
  });

  it('does not turn recognized HTML into live markup', async () => {
    const hostile = { ...RESULT, markdown: '<img src=x onerror=alert(1)> hi' };
    render(<Harness recognize={vi.fn().mockResolvedValue(hostile)} />);
    await runImport();

    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.querySelector('.markdown-canvas img')).toBeNull();
  });
});
