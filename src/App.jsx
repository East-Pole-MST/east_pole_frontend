import { AuthProvider } from './auth/AuthProvider.jsx';
import AppRoutes from './services/routes.jsx';

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
