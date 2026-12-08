// Turns a cursor position into the coordinates stored in the database, and finds a
// bookmark again after the document has been edited.
//
// Stored coordinates are made of plain text rather than editor positions: the page
// is loaded from Markdown every time, so editor positions change between visits.
// The offset is the fast path; the surrounding text makes the anchor survive edits.

export const ANCHOR_TEXT_LENGTH = 40;
export const ANCHOR_PREFIX_LENGTH = 20;

/** Collapses runs of whitespace so reflowed text still matches. */
export function collapseWhitespace(text) {
  return text.replace(/\s+/g, ' ').trim();
}

/** The document\'s text, with "\n" between blocks, which is the offset space. */
export function documentText(doc) {
  return doc.textBetween(0, doc.content.size, '\n', '\n');
}

/**
 * The editor position for a character offset. Offsets and positions are both
 * monotonic, so a binary search finds the spot without walking every node.
 */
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

/** The durable anchor for a cursor position. */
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

/** Matches `wanted` with any run of whitespace wherever it has a space. */
function wantedPattern(wanted, flags) {
  return new RegExp(wanted.split(' ').map(escapeRegExp).join('\\s+'), flags);
}

/**
 * Whether the text at `offset` reads as `wanted`. The anchor text was captured with
 * its leading whitespace trimmed, so whitespace right at the offset is skipped here
 * too. That whitespace is the line break when the cursor was at the end of a line:
 * without skipping it, such a bookmark would move to the start of the next line.
 */
function matchesAt(text, offset, wanted) {
  const pattern = new RegExp(`\\s*${wantedPattern(wanted).source}`, 'y');
  pattern.lastIndex = offset;
  return pattern.test(text);
}

/**
 * Where a stored anchor now sits, or null when the text it referred to is gone.
 * Tries the stored offset first, then looks for the text: edits above the anchor
 * shift it, and reflowed text changes its spacing.
 */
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