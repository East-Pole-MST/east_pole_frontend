import { Route, Routes } from 'react-router-dom';
import RequireAuth from '../auth/RequireAuth.jsx';
import AppLayout from '../components/AppLayout.jsx';
import DocumentDetailsPage from '../pages/DocumentDetailsPage.jsx';
import DocumentsPage from '../pages/DocumentsPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<DocumentDetailsPage documentId="morning-pages" />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="documents/:documentId" element={<DocumentDetailsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
