import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import { AuthLoading } from '../auth/RequireAuth.jsx';

export default function LoginPage() {
  const { session, loading, signIn, signUp } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <AuthLoading />;

  if (session) {
    const from = location.state?.from;
    return <Navigate to={from ? `${from.pathname}${from.search ?? ''}` : '/'} replace />;
  }

  const isSignUp = mode === 'sign-up';

  function switchMode() {
    setMode(isSignUp ? 'sign-in' : 'sign-up');
    setError('');
    setNotice('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    const address = email.trim();

    try {
      const { data, error: authError } = isSignUp
        ? await signUp(address, password)
        : await signIn(address, password);

      if (authError) {
        setError(authError.message);
        return;
      }

      // This project requires email confirmation, so sign-up returns no session.
      // A successful sign-in needs no handling here: the new session re-renders
      // this page, and the redirect above takes over.
      if (isSignUp && !data.session) {
        setNotice(`We sent a confirmation link to ${address}. Open it to finish creating your account, then sign in.`);
        setPassword('');
        setMode('sign-in');
      }
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-heading">
        <div className="wordmark auth-brand">
          <span className="wordmark-mark" aria-hidden="true">E</span>
          <span>east pole</span>
        </div>

        <h1 id="auth-heading">{isSignUp ? 'Create your account' : 'Sign in'}</h1>
        <p className="auth-subtitle">
          {isSignUp ? 'Start a quiet place for your writing.' : 'Welcome back to your writing desk.'}
        </p>

        {notice && (
          <p className="auth-notice" role="status">
            {notice}
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              name="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              minLength={isSignUp ? 6 : undefined}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting
              ? isSignUp
                ? 'Creating account…'
                : 'Signing in…'
              : isSignUp
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {isSignUp ? 'Already have an account?' : 'New to East Pole?'}{' '}
          <button type="button" className="auth-link" onClick={switchMode}>
            {isSignUp ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </section>
    </main>
  );
}
