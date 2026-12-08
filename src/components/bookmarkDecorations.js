import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { positionForAnchor } from './bookmarkAnchors.js';

// The marker is a widget: an empty inline span at the anchor. It draws nothing itself.
// The editor measures it to put the bookmark's dot in the page margin, so the dot
// follows the text as the user types instead of being positioned by hand, and the
// marker never takes part in the layout.
function marker(bookmark) {
  const element = document.createElement('span');
  element.className = 'bookmark-marker';
  element.dataset.bookmarkId = bookmark.id;
  element.setAttribute('aria-hidden', 'true');
  if (bookmark.label) element.title = bookmark.label;
  return element;
}

function build(doc, bookmarks) {
  const decorations = [];
  for (const bookmark of bookmarks) {
    const position = positionForAnchor(doc, bookmark);
    // The text this bookmark referred to is gone; the rail still lists it.
    if (position === null) continue;
    decorations.push(Decoration.widget(position, marker(bookmark), { side: -1, key: bookmark.id }));
  }
  return DecorationSet.create(doc, decorations);
}

/**
 * Marks every bookmark's anchor in the document.
 *
 * This has to be a Tiptap extension rather than a bare ProseMirror plugin: Tiptap
 * only registers plugins returned by addProseMirrorPlugins. Decorations are rebuilt
 * from the current document on every view update, so they follow edits without
 * anything having to tell them the document changed.
 */
export const BookmarkDecorations = (options) =>
  Extension.create({
    name: 'bookmarkDecorations',

    addProseMirrorPlugins() {
      return [
        new Plugin({
          props: {
            decorations: (state) => build(state.doc, options.getBookmarks()),
          },
        }),
      ];
    },
  });