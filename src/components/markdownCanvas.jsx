import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { TextSelection } from '@tiptap/pm/state';
import { anchorAt, positionForAnchor } from './bookmarkAnchors.js';
import { BookmarkDecorations } from './bookmarkDecorations.js';

// Images in the Markdown (![alt](src)). Their `src` is kept as written, so a private
// upload stays "upload:<path>" in the saved Markdown. To show one, the node asks
// resolveSrc(src) for an address it can load (a signed URL), and marks the image as
// missing if there is none.
const DocumentImage = Image.extend({
  addOptions() {
    return { ...this.parent?.(), resolveSrc: async (src) => src };
  },

  addNodeView() {
    const { resolveSrc } = this.options;
    return ({ node }) => {
      const img = document.createElement('img');
      img.className = 'document-image';
      let shownSrc;

      const show = (attrs) => {
        img.alt = attrs.alt ?? '';
        if (attrs.title) img.title = attrs.title;
        else img.removeAttribute('title');
        if (attrs.src === shownSrc) return;

        const src = attrs.src;
        shownSrc = src;
        img.removeAttribute('src');
        img.classList.remove('missing');
        img.classList.add('loading');
        Promise.resolve()
          .then(() => resolveSrc(src))
          .catch(() => null)
          .then((url) => {
            if (shownSrc !== src) return; // the image changed while this one loaded
            img.classList.remove('loading');
            if (url) img.src = url;
            else img.classList.add('missing');
          });
      };

      show(node.attrs);
      return {
        dom: img,
        update(updated) {
          if (updated.type !== node.type) return false;
          show(updated.attrs);
          return true;
        },
      };
    };
  },
});

const imageFiles = (fileList) => Array.from(fileList ?? []).filter((file) => file.type.startsWith('image/'));

// Two measured lists are the same when they mark the same anchors in the same
// places. Measuring runs after every edit and resize, so this stops a re-render when
// nothing actually moved.
function sameAnchors(current, next) {
  if (current.length !== next.length) return false;
  return current.every((item, index) => {
    const other = next[index];
    return item.id === other.id && item.label === other.label && item.top === other.top;
  });
}

// `content` is only the starting Markdown. After that the editor owns the text and
// reports each change to `onChange(markdown)`.
//
// A ref exposes:
//   insertMarkdown(markdown, { replace })  for importing recognized text. It parses the
//     Markdown into editor nodes (never raw HTML) and goes through the normal editor
//     transaction, so undo works and the change is reported through `onChange`.
//   insertImage({ src, alt })  puts an image where the cursor is, or at the end if the
//     writer hasn't clicked into the text yet.
//   getAnchorAtCursor() and jumpTo(bookmark)  for bookmarks (see below).
//
// `resolveImageSrc(src)` turns an image's src into an address to load (see above).
// `onImageFiles(files)` receives images pasted or dropped into the text; the cursor is
// already where they should go.
//
// `bookmarks` are drawn as dots in the page's right-hand margin. Each dot is measured
// from its anchor after every edit, so it stays beside its line as the text reflows.
const MarkdownCanvas = forwardRef(function MarkdownCanvas(
  { content = '', editable = true, onChange, onImageFiles, resolveImageSrc, bookmarks = [] },
  ref,
) {
  // The editor is created once, so read the latest callbacks through refs.
  const onChangeRef = useRef(onChange);
  const onImageFilesRef = useRef(onImageFiles);
  const resolveRef = useRef(resolveImageSrc);
  const placedCursorRef = useRef(false);
  useEffect(() => {
    onChangeRef.current = onChange;
    onImageFilesRef.current = onImageFiles;
    resolveRef.current = resolveImageSrc;
  }, [onChange, onImageFiles, resolveImageSrc]);

  // The decoration plugin reads the latest bookmarks through a ref.
  const bookmarksRef = useRef(bookmarks);
  useEffect(() => {
    bookmarksRef.current = bookmarks;
  }, [bookmarks]);

  // Redraw the markers when bookmarks are added or removed. The transaction is
  // meta-only and kept out of the undo history. It is also marked preventUpdate: the
  // editor may still append to it (the trailing empty paragraph after a list, for
  // example), and that must not reach onChange, or merely opening a document would
  // count as an edit and autosave it.
  const lastBookmarksRef = useRef(bookmarks);

  // The page box, plus the dots drawn in its right-hand margin: one per bookmark,
  // with `top` measured from the top of the page box so they stay beside their text.
  const pageRef = useRef(null);
  const [anchors, setAnchors] = useState([]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      DocumentImage.configure({
        resolveSrc: (src) => (resolveRef.current ? resolveRef.current(src) : src),
      }),
      Markdown.configure({
        html: false,
      }),
      BookmarkDecorations({ getBookmarks: () => bookmarksRef.current }),
    ],
    content,
    contentType: 'markdown',
    editable,
    editorProps: {
      attributes: {
        'aria-label': 'Document content',
      },
      handlePaste: (view, event) => {
        const files = imageFiles(event.clipboardData?.files);
        if (files.length === 0 || !onImageFilesRef.current) return false;
        placedCursorRef.current = true;
        onImageFilesRef.current(files);
        return true;
      },
      handleDrop: (view, event, slice, moved) => {
        const files = imageFiles(event.dataTransfer?.files);
        if (moved || files.length === 0 || !onImageFilesRef.current) return false;
        const target = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (target) {
          view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(target.pos))));
        }
        placedCursorRef.current = true;
        onImageFilesRef.current(files);
        return true;
      },
    },
    onFocus: () => {
      placedCursorRef.current = true;
    },
    onUpdate: ({ editor: updated }) => {
      onChangeRef.current?.(updated.getMarkdown());
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (lastBookmarksRef.current === bookmarks) return;
    lastBookmarksRef.current = bookmarks;

    editor.view.dispatch(
      editor.state.tr
        .setMeta('bookmarkRefresh', true)
        .setMeta('addToHistory', false)
        .setMeta('preventUpdate', true),
    );
  }, [editor, bookmarks]);

  // Finds where each bookmark's anchor sits on the rendered page.
  const measureAnchors = useCallback(() => {
    const page = pageRef.current;
    if (!editor || !page) return;

    const pageTop = page.getBoundingClientRect().top;

    // The vertical middle of the line an anchor is on. The caret rect is the exact
    // answer; the widget's own box (or its top) is the fallback for engines that
    // cannot measure a position, such as jsdom.
    const middleOf = (bookmark, position) => {
      try {
        const coords = editor.view.coordsAtPos(position);
        if (Number.isFinite(coords?.top)) {
          const height = coords.bottom - coords.top;
          return height > 0 ? coords.top + height / 2 : coords.top;
        }
      } catch {
        // Measuring the position is not possible here; use the element instead.
      }

      const marker = editor.view.dom.querySelector(`[data-bookmark-id="${bookmark.id}"]`);
      if (!marker) return null;
      const rect = marker.getBoundingClientRect();
      return rect.height > 0 ? rect.top + rect.height / 2 : rect.top;
    };

    const next = [];

    for (const bookmark of bookmarksRef.current) {
      const position = positionForAnchor(editor.state.doc, bookmark);
      // The text this bookmark pointed at is gone, so there is nothing to mark.
      if (position === null) continue;

      const middle = middleOf(bookmark, position);
      if (middle === null) continue;

      // Half-pixel steps: sub-pixel layout jitter should not cause a re-render.
      const top = Math.round((middle - pageTop) * 2) / 2;
      next.push({ id: bookmark.id, label: bookmark.label ?? '', top });
    }

    setAnchors((current) => (sameAnchors(current, next) ? current : next));
  }, [editor]);

  // Keep the dots beside their text: once the editor has drawn, after every edit,
  // when the window changes width, once webfonts have settled, and when images in the
  // text finish loading (the ResizeObserver sees the text grow).
  useEffect(() => {
    if (!editor) return;
    let cancelled = false;
    const run = () => {
      if (!cancelled) measureAnchors();
    };

    const timer = setTimeout(run, 0);
    editor.on('update', run);
    window.addEventListener('resize', run);
    // jsdom has no ResizeObserver, so it is optional.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null;
    observer?.observe(editor.view.dom);
    document.fonts?.ready?.then(run, () => {});

    return () => {
      cancelled = true;
      clearTimeout(timer);
      editor.off('update', run);
      window.removeEventListener('resize', run);
      observer?.disconnect();
    };
  }, [editor, measureAnchors, bookmarks]);

  /** Scrolls to a bookmark and puts the cursor there. False when its text is gone. */
  const jumpToBookmark = useCallback(
    (bookmark) => {
      if (!editor || !bookmark) return false;
      const position = positionForAnchor(editor.state.doc, bookmark);
      if (position === null) return false;

      const marker = editor.view.dom.querySelector(`[data-bookmark-id="${bookmark.id}"]`);
      // jsdom and some embedded webviews have no scrollIntoView on elements, so call
      // it only when it exists. An optional call keeps `this` bound to the element.
      marker?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
      editor.commands.setTextSelection(position);
      placedCursorRef.current = true;
      return true;
    },
    [editor],
  );

  useImperativeHandle(
    ref,
    () => ({
      /** The name-able anchor at the cursor, or null when the editor is not ready. */
      getAnchorAtCursor() {
        if (!editor) return null;
        return anchorAt(editor.state.doc, editor.state.selection.from);
      },

      jumpTo: jumpToBookmark,

      insertMarkdown(markdown, { replace = false } = {}) {
        if (!editor || !markdown.trim()) return false;
        const chain = editor.chain().focus();
        if (replace) {
          return chain.setContent(markdown, { contentType: 'markdown' }).run();
        }
        // Append after the existing content; nothing already written is touched.
        return chain
          .insertContentAt(editor.state.doc.content.size, markdown, { contentType: 'markdown' })
          .run();
      },

      insertImage({ src, alt }) {
        if (!editor) return false;
        const image = { type: 'image', attrs: { src, alt } };
        if (!placedCursorRef.current) {
          return editor.chain().insertContentAt(editor.state.doc.content.size, image).run();
        }
        return editor.chain().focus().insertContent(image).run();
      },
    }),
    [editor, jumpToBookmark],
  );

  function handleDotClick(id) {
    jumpToBookmark(bookmarksRef.current.find((bookmark) => bookmark.id === id));
  }

  return (
    <div className="markdown-canvas" ref={pageRef}>
      <EditorContent editor={editor} />

      {/* The indicators: one dot per bookmark, in the page's right-hand margin. */}
      {anchors.length > 0 && (
        <div className="bookmark-gutter">
          {anchors.map((anchor) => (
            <button
              key={anchor.id}
              type="button"
              className="bookmark-dot"
              style={{ top: `${anchor.top}px` }}
              title={anchor.label || 'Bookmark'}
              aria-label={`Jump to bookmark ${anchor.label || 'Bookmark'}`}
              onClick={() => handleDotClick(anchor.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
});

export default MarkdownCanvas;
