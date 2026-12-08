import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { TextSelection } from '@tiptap/pm/state';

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

// `content` is only the starting Markdown. After that the editor owns the text and
// reports each change to `onChange(markdown)`.
//
// A ref exposes:
//   insertMarkdown(markdown, { replace })  for importing recognized text. It parses the
//     Markdown into editor nodes (never raw HTML) and goes through the normal editor
//     transaction, so undo works and the change is reported through `onChange`.
//   insertImage({ src, alt })  puts an image where the cursor is, or at the end if the
//     writer hasn't clicked into the text yet.
//
// `resolveImageSrc(src)` turns an image's src into an address to load (see above).
// `onImageFiles(files)` receives images pasted or dropped into the text; the cursor is
// already where they should go.
const MarkdownCanvas = forwardRef(function MarkdownCanvas(
  { content = '', editable = true, onChange, onImageFiles, resolveImageSrc },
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

  const editor = useEditor({
    extensions: [
      StarterKit,
      DocumentImage.configure({
        resolveSrc: (src) => (resolveRef.current ? resolveRef.current(src) : src),
      }),
      Markdown.configure({
        html: false,
      }),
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

  useImperativeHandle(
    ref,
    () => ({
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
    [editor],
  );

  return (
    <div className="markdown-canvas">
      <EditorContent editor={editor} />
    </div>
  );
});

export default MarkdownCanvas;
