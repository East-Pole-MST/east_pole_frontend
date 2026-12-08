import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../utils/supabase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Supabase calls this with INITIAL_SESSION once it has read the stored session
    // (or a confirmation link in the URL), then again on every sign-in, sign-out and
    // token refresh. Keep it synchronous: awaiting other Supabase calls in here can deadlock.
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
      signUp: (email, password) =>
        supabase.auth.signUp({
          email,
          password,
          // The confirmation email links back to this app, including its base path
          // (/east_pole_frontend/ on GitHub Pages). The URL must be listed under
          // Supabase Dashboard → Authentication → URL Configuration → Redirect URLs.
          options: { emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href },
        }),
      signOut: () => supabase.auth.signOut(),
    }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return context;
}
