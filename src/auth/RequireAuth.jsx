import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider.jsx';

export function AuthLoading() {
  return (
    <div className="auth-loading" role="status">
      Loading…
    </div>
  );
}

export default function RequireAuth() {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) return <AuthLoading />;
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />;

  return <Outlet />;
}
