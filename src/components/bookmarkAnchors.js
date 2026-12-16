// Anchors are a text offset plus the following text: editor positions change between visits.

export const ANCHOR_TEXT_LENGTH = 40;
export const ANCHOR_PREFIX_LENGTH = 20;

export function collapseWhitespace(text) {
  return text.replace(/\s+/g, ' ').trim();
}

export function documentText(doc) {
  return doc.textBetween(0, doc.content.size, '\n', '\n');
}

export function positionForOffset(doc, offset) {
  if (offset <= 0) return 0;

  let low = 0;
  let high = doc.content.size;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (doc.textBetween(0, middle, '\n', '\n').length < offset) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function anchorAt(doc, position) {
  const text = documentText(doc);
  const offset = Math.min(doc.textBetween(0, position, '\n', '\n').length, text.length);

  return {
    anchorOffset: offset,
    anchorText: collapseWhitespace(text.slice(offset, offset + ANCHOR_TEXT_LENGTH)),
    anchorPrefix: collapseWhitespace(text.slice(Math.max(0, offset - ANCHOR_PREFIX_LENGTH), offset)),
  };
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function wantedPattern(wanted, flags) {
  return new RegExp(wanted.split(' ').map(escapeRegExp).join('\\s+'), flags);
}

/** The anchor text was trimmed, so skip leading whitespace, or end-of-line bookmarks jump to the next line. */
function matchesAt(text, offset, wanted) {
  const pattern = new RegExp(`\\s*${wantedPattern(wanted).source}`, 'y');
  pattern.lastIndex = offset;
  return pattern.test(text);
}

export function positionForAnchor(doc, bookmark) {
  const text = documentText(doc);
  const offset = Math.max(0, Math.min(bookmark.anchor_offset ?? 0, text.length));
  const raw = bookmark.anchor_text ?? '';
  const wanted = collapseWhitespace(raw);

  if (!wanted) return positionForOffset(doc, offset);
  if (matchesAt(text, offset, wanted)) return positionForOffset(doc, offset);

  const exact = text.indexOf(raw);
  if (exact !== -1 && matchesAt(text, exact, wanted)) return positionForOffset(doc, exact);

  const match = wantedPattern(wanted, 'i').exec(text);
  return match ? positionForOffset(doc, match.index) : null;
}