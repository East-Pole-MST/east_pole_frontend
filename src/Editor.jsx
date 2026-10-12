import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

function Editor({ content, onChange }) {
  const editor = useEditor({
    extensions: [StarterKit],
    content,

    editorProps: {
      attributes: {
        'aria-label': 'Document text',
        spellcheck: 'true',
      },
    },

    onCreate: ({ editor }) => {
      onChange(editor.getHTML(), editor.getText());
    },

    onUpdate: ({ editor }) => {
      onChange(editor.getHTML(), editor.getText());
    },
  });

  if (!editor) {
    return null;
  }

  return <EditorContent editor={editor} className="body-input" />;
}

export default Editor;

