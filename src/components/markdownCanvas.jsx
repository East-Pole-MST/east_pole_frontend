import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';

export default function MarkdownCanvas({ content = '', editable = true }) {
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
  });

  return (
    <div className="markdown-canvas">
      <EditorContent editor={editor} />
    </div>
  );
}