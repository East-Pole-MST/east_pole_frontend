import { useParams } from 'react-router-dom';
import MarkdownCanvas from '../components/markdownCanvas.jsx';
import { documentTree, findDocumentById } from '../mockData/markdownCard.js';

export default function DocumentDetailsPage({ documentId: defaultDocumentId }) {
  const { documentId: routeDocumentId } = useParams();
  const document = findDocumentById(documentTree, routeDocumentId ?? defaultDocumentId);

  if (!document) {
    return (
      <section className="simple-page">
        <h1>Document not found</h1>
        <p>Choose a document from the directory.</p>
      </section>
    );
  }

  return (
    <section className="document-page" aria-live="polite">
      <h1>{document.title}</h1>
      <MarkdownCanvas key={document.id} content={document.content} />
    </section>
  );
}
