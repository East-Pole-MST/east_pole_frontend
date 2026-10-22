import { Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import DocumentDetailsPage from './pages/DocumentDetailsPage.jsx';
import DocumentsPage from './pages/DocumentsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import WriterPage from './pages/WriterPage.jsx';

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<WriterPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="documents/:documentId" element={<DocumentDetailsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
