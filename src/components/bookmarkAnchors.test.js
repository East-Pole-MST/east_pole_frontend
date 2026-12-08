import { describe, expect, it } from 'vitest';
import { anchorAt, documentText, positionForAnchor, positionForOffset } from './bookmarkAnchors.js';

// The anchor helpers only use textBetween/content.size, so a plain string stands in
// for a ProseMirror document: positions and offsets are the same thing here.
function fakeDoc(text) {
  return {
    content: { size: text.length },
    textBetween: (from, to) => text.slice(from, to),
  };
}

function bookmark(overrides) {
  return { anchor_offset: 0, anchor_text: '', anchor_prefix: '', ...overrides };
}

const TEXT = 'Alpha beta gamma\nDelta epsilon zeta';

describe('bookmark anchors', () => {
  it('reads the whole document text', () => {
    expect(documentText(fakeDoc(TEXT))).toBe(TEXT);
  });

  it('converts an offset to a position', () => {
    const doc = fakeDoc(TEXT);
    expect(positionForOffset(doc, 0)).toBe(0);
    expect(positionForOffset(doc, 6)).toBe(6);
    expect(positionForOffset(doc, TEXT.length)).toBe(TEXT.length);
  });

  it('captures the text that follows the cursor', () => {
    const anchor = anchorAt(fakeDoc(TEXT), 6);
    expect(anchor.anchorOffset).toBe(6);
    expect(anchor.anchorText).toBe('beta gamma Delta epsilon zeta');
    expect(anchor.anchorPrefix).toBe('Alpha');
  });

  it('finds a bookmark that has not moved', () => {
    const doc = fakeDoc(TEXT);
    const stored = bookmark({ anchor_offset: 6, anchor_text: 'beta gamma' });
    expect(positionForAnchor(doc, stored)).toBe(6);
  });

  it('keeps a bookmark made at the end of a line on that line', () => {
    const doc = fakeDoc(TEXT);
    const anchor = anchorAt(doc, 16); // after "gamma", before the line break
    const stored = bookmark({ anchor_offset: anchor.anchorOffset, anchor_text: anchor.anchorText });
    expect(positionForAnchor(doc, stored)).toBe(16);
  });

  it('keeps a bookmark made just before a space where it was made', () => {
    const doc = fakeDoc(TEXT);
    const anchor = anchorAt(doc, 5); // after "Alpha"
    const stored = bookmark({ anchor_offset: anchor.anchorOffset, anchor_text: anchor.anchorText });
    expect(positionForAnchor(doc, stored)).toBe(5);
  });

  it('finds a bookmark after text was inserted above it', () => {
    const doc = fakeDoc('Brand new first line\n' + TEXT);
    const stored = bookmark({ anchor_offset: 6, anchor_text: 'beta gamma' });
    expect(positionForAnchor(doc, stored)).toBe(27);
  });

  it('finds a bookmark after the text was reflowed', () => {
    const doc = fakeDoc('Alpha beta\ngamma\nDelta');
    const stored = bookmark({ anchor_offset: 0, anchor_text: 'beta gamma' });
    expect(positionForAnchor(doc, stored)).toBe(6);
  });

  it('reports an anchor whose text was removed', () => {
    const doc = fakeDoc('Completely different words');
    const stored = bookmark({ anchor_offset: 6, anchor_text: 'beta gamma' });
    expect(positionForAnchor(doc, stored)).toBeNull();
  });

  it('falls back to the offset when no text was stored', () => {
    const doc = fakeDoc(TEXT);
    expect(positionForAnchor(doc, bookmark({ anchor_offset: 12 }))).toBe(12);
  });
});