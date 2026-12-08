import { cleanup, render, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MarkdownCanvas from './markdownCanvas.jsx';

afterEach(cleanup);

function bookmark(overrides = {}) {
  return {
    id: 'b1',
    label: 'Intro',
    anchor_offset: 0,
    anchor_text: 'Hello world',
    anchor_prefix: '',
    ...overrides,
  };
}

async function mountEditor(props) {
  const ref = createRef();
  const view = render(<MarkdownCanvas ref={ref} content="Hello world" {...props} />);
  await waitFor(() => expect(view.container.querySelector('.markdown-canvas .tiptap')).toBeTruthy());
  return { ...view, ref };
}

describe('bookmark markers', () => {
  it('draws a marker at the anchored spot', async () => {
    const { container } = await mountEditor({ bookmarks: [bookmark()] });
    expect(container.querySelector('.bookmark-marker')).toBeTruthy();
  });

  it('draws a dot in the page margin for each bookmark', async () => {
    const { container } = await mountEditor({ bookmarks: [bookmark()] });

    await waitFor(() => expect(container.querySelectorAll('.bookmark-dot')).toHaveLength(1));
    const gutter = container.querySelector('.markdown-canvas > .bookmark-gutter');
    expect(gutter).toBeTruthy();
    expect(container.querySelector('.bookmark-dot').getAttribute('title')).toBe('Intro');
  });

  it('leaves out a dot whose anchored text is gone', async () => {
    const { container } = await mountEditor({
      bookmarks: [bookmark({ anchor_offset: 0, anchor_text: 'text that is not here' })],
    });

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(container.querySelector('.bookmark-dot')).toBeNull();
  });

  it('draws a marker for a bookmark added later, without touching the document', async () => {
    const onChange = vi.fn();
    const { container, rerender } = await mountEditor({ bookmarks: [], onChange });

    rerender(<MarkdownCanvas content="Hello world" bookmarks={[bookmark()]} onChange={onChange} />);
    await waitFor(() => expect(container.querySelector('.bookmark-marker')).toBeTruthy());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('jumps to a bookmark, and refuses one whose text is gone', async () => {
    const { ref } = await mountEditor({ bookmarks: [bookmark()] });

    expect(ref.current.jumpTo(bookmark())).toBe(true);
    expect(
      ref.current.jumpTo(bookmark({ anchor_offset: 0, anchor_text: 'text that is not here' })),
    ).toBe(false);
  });

  it('can describe the spot at the cursor', async () => {
    const { ref } = await mountEditor({ bookmarks: [] });

    const anchor = ref.current.getAnchorAtCursor();
    expect(anchor.anchorOffset).toBe(0);
    expect(anchor.anchorText).toBe('Hello world');
  });
});