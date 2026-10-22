//This is the base markdown component, this will be the canvas basically

import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';

export default function MarkdownCanvas() {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Markdown.configure({
        html: false,
      }),
    ],
    content: '',
  });

  return (
    <div className="markdown-canvas">
      <EditorContent editor={editor} />
    </div>
  );
}