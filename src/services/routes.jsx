import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '../components/AppLayout.jsx';
import DocumentDetailsPage from '../pages/DocumentDetailsPage.jsx';
import DocumentsPage from '../pages/DocumentsPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';

const IntegrationTestPage = lazy(
    () => import('../pages/IntegrationTestPage.jsx')
);

export default function AppRoutes() {
    return (
        <Routes>
            <Route
                path="integration-test"
                element={
                    <Suspense fallback={<p>Loading...</p>}>
                        <IntegrationTestPage />
                    </Suspense>
                }
            />

            <Route element={<AppLayout />}>
                <Route
                    index
                    element={
                        <DocumentDetailsPage
                            documentId="morning-pages"
                        />
                    }
                />

                <Route
                    path="documents"
                    element={<DocumentsPage />}
                />

                <Route
                    path="documents/:documentId"
                    element={<DocumentDetailsPage />}
                />

                <Route
                    path="settings"
                    element={<SettingsPage />}
                />

                <Route
                    path="*"
                    element={<NotFoundPage />}
                />
            </Route>
        </Routes>
    );
}
