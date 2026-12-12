import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { TextSelection } from '@tiptap/pm/state';
import { anchorAt, positionForAnchor } from './bookmarkAnchors.js';
import { BookmarkDecorations } from './bookmarkDecorations.js';

// src stays "upload:<path>" in the Markdown; resolveSrc gives a loadable URL.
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

function sameAnchors(current, next) {
  if (current.length !== next.length) return false;
  return current.every((item, index) => {
    const other = next[index];
    return item.id === other.id && item.label === other.label && item.top === other.top;
  });
}

const MarkdownCanvas = forwardRef(function MarkdownCanvas(
  { content = '', editable = true, onChange, onImageFiles, resolveImageSrc, bookmarks = [] },
  ref,
) {
  // Created once, so read the latest callbacks through refs.
  const onChangeRef = useRef(onChange);
  const onImageFilesRef = useRef(onImageFiles);
  const resolveRef = useRef(resolveImageSrc);
  const placedCursorRef = useRef(false);
  useEffect(() => {
    onChangeRef.current = onChange;
    onImageFilesRef.current = onImageFiles;
    resolveRef.current = resolveImageSrc;
  }, [onChange, onImageFiles, resolveImageSrc]);

  const bookmarksRef = useRef(bookmarks);
  useEffect(() => {
    bookmarksRef.current = bookmarks;
  }, [bookmarks]);

  // preventUpdate: the editor may append to this transaction, and opening a document must not count as an edit.
  const lastBookmarksRef = useRef(bookmarks);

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

  const measureAnchors = useCallback(() => {
    const page = pageRef.current;
    if (!editor || !page) return;

    const pageTop = page.getBoundingClientRect().top;

    const middleOf = (bookmark, position) => {
      try {
        const coords = editor.view.coordsAtPos(position);
        if (Number.isFinite(coords?.top)) {
          const height = coords.bottom - coords.top;
          return height > 0 ? coords.top + height / 2 : coords.top;
        }
      } catch {
      }

      const marker = editor.view.dom.querySelector(`[data-bookmark-id="${bookmark.id}"]`);
      if (!marker) return null;
      const rect = marker.getBoundingClientRect();
      return rect.height > 0 ? rect.top + rect.height / 2 : rect.top;
    };

    const next = [];

    for (const bookmark of bookmarksRef.current) {
      const position = positionForAnchor(editor.state.doc, bookmark);
      if (position === null) continue;

      const middle = middleOf(bookmark, position);
      if (middle === null) continue;

      // Half-pixel steps: sub-pixel jitter shouldn't re-render.
      const top = Math.round((middle - pageTop) * 2) / 2;
      next.push({ id: bookmark.id, label: bookmark.label ?? '', top });
    }

    setAnchors((current) => (sameAnchors(current, next) ? current : next));
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    let cancelled = false;
    const run = () => {
      if (!cancelled) measureAnchors();
    };

    const timer = setTimeout(run, 0);
    editor.on('update', run);
    window.addEventListener('resize', run);
    // jsdom has no ResizeObserver.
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

  const jumpToBookmark = useCallback(
    (bookmark) => {
      if (!editor || !bookmark) return false;
      const position = positionForAnchor(editor.state.doc, bookmark);
      if (position === null) return false;

      const marker = editor.view.dom.querySelector(`[data-bookmark-id="${bookmark.id}"]`);
      // scrollIntoView is missing in jsdom and some webviews; the optional call keeps `this` bound.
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
