import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { positionForAnchor } from './bookmarkAnchors.js';

// An empty inline span; the editor measures it to place the margin dot.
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
    if (position === null) continue;
    decorations.push(Decoration.widget(position, marker(bookmark), { side: -1, key: bookmark.id }));
  }
  return DecorationSet.create(doc, decorations);
}

/** Must be a Tiptap extension: Tiptap only registers plugins from addProseMirrorPlugins. */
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