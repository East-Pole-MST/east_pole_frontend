import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';

// `content` is only the starting Markdown. After that the editor owns the text and
// reports each change to `onChange(markdown)`.
//
// A ref exposes insertMarkdown(markdown, { replace }) for importing recognized text.
// It parses the Markdown into editor nodes (never raw HTML) and goes through the normal
// editor transaction, so undo works and the change is reported through `onChange`.
const MarkdownCanvas = forwardRef(function MarkdownCanvas({ content = '', editable = true, onChange }, ref) {
  // The editor is created once, so read the latest onChange through a ref.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit,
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
