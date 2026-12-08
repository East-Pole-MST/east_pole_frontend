import { Route, Routes } from 'react-router-dom';
import RequireAuth from '../auth/RequireAuth.jsx';
import AppLayout from '../components/AppLayout.jsx';
import { DocumentsProvider } from '../documents/DocumentsProvider.jsx';
import DocumentDetailsPage from '../pages/DocumentDetailsPage.jsx';
import DocumentsPage from '../pages/DocumentsPage.jsx';
import FolderPage from '../pages/FolderPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route
          element={
            <DocumentsProvider>
              <AppLayout />
            </DocumentsProvider>
          }
        >
          <Route index element={<DocumentsPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="documents/:documentId" element={<DocumentDetailsPage />} />
          <Route path="folders/:folderId" element={<FolderPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
