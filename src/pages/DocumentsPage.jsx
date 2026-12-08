import { useDocuments } from '../documents/DocumentsProvider.jsx';

export default function DocumentsPage() {
  const { documents, status } = useDocuments();
  const empty = status === 'ready' && documents.length === 0;

  return (
    <section className="simple-page">
      <h1>My documents</h1>
      <p>
        {empty
          ? 'You have no documents yet. Choose New document in the sidebar to start writing.'
          : 'Select a document from the directory, or choose New document to start a new one. Use New folder to group documents together.'}
      </p>
      <p>Everything you write is saved to your account as you type.</p>
    </section>
  );
}
