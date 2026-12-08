import { useEffect, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';

// `content` is only the starting Markdown. After that the editor owns the text and
// reports each change to `onChange(markdown)`.
export default function MarkdownCanvas({ content = '', editable = true, onChange }) {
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

  return (
    <div className="markdown-canvas">
      <EditorContent editor={editor} />
    </div>
  );
}
