import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';

// A stand-in for supabase.auth, so the tests never call the real Supabase project
// and run without a .env file (as in CI).
const fakeAuth = vi.hoisted(() => {
  const listeners = new Set();
  let session = null;
  const emit = (event) => listeners.forEach((listener) => listener(event, session));

  return {
    setSession(nextSession) {
      session = nextSession;
    },
    onAuthStateChange: vi.fn((listener) => {
      listeners.add(listener);
      // Like the real client, report the stored session asynchronously.
      Promise.resolve().then(() => listener('INITIAL_SESSION', session));
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    }),
    signInWithPassword: vi.fn(async ({ email }) => {
      session = { user: { email } };
      emit('SIGNED_IN');
      return { data: { session, user: session.user }, error: null };
    }),
    // Email confirmation is on, so sign-up returns a user but no session.
    signUp: vi.fn(async ({ email }) => ({ data: { session: null, user: { email } }, error: null })),
    signOut: vi.fn(async () => {
      session = null;
      emit('SIGNED_OUT');
      return { error: null };
    }),
  };
});

vi.mock('./utils/supabase.js', () => ({ supabase: { auth: fakeAuth } }));

const EMAIL = 'writer@example.com';
const PASSWORD = 'correct horse battery';

beforeEach(() => {
  fakeAuth.setSession(null);
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function fillCredentials() {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: EMAIL } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: PASSWORD } });
}

describe('document workspace', () => {
  beforeEach(() => {
    fakeAuth.setSession({ user: { email: EMAIL } });
  });

  it('opens the first document on the index route', async () => {
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Morning pages' })).toBeTruthy();
    expect(screen.getByText(/A quiet place to begin/)).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
  });

  it('keeps the document directory visible while changing routes', async () => {
    renderApp();

    expect(await screen.findByRole('navigation', { name: 'Document directory' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'My documents' }));

    expect(screen.getByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
  });

  it('opens other documents in the content area while retaining the directory', async () => {
    renderApp();

    expect(await screen.findByRole('navigation', { name: 'Document directory' })).toBeTruthy();
    expect(screen.getByText('Writing')).toBeTruthy();
    expect(screen.getByText('Projects')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Morning pages' }));

    expect(screen.getByRole('heading', { name: 'Morning pages' })).toBeTruthy();
    expect(screen.getByText(/A quiet place to begin/)).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Garden plan' }));

    expect(screen.getByRole('heading', { name: 'Garden plan' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Spring' })).toBeTruthy();
    expect(screen.getByText('Prepare the raised beds')).toBeTruthy();
  });

  it('shows the documents landing content from the directory root', async () => {
    renderApp();

    fireEvent.click(await screen.findByRole('link', { name: 'My documents' }));

    expect(screen.getByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(screen.getByText(/Select a document from the directory/)).toBeTruthy();
  });
});

describe('authentication', () => {
  it('sends signed-out visitors to the sign-in page', async () => {
    renderApp('/documents/garden-plan');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Document directory' })).toBeNull();
  });

  it('signs in and returns to the page the visitor asked for', async () => {
    renderApp('/documents/garden-plan');

    await screen.findByRole('heading', { name: 'Sign in' });
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Garden plan' })).toBeTruthy();
    expect(fakeAuth.signInWithPassword).toHaveBeenCalledWith({ email: EMAIL, password: PASSWORD });
  });

  it('shows the error Supabase returns when sign-in fails', async () => {
    fakeAuth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: { message: 'Invalid login credentials' },
    });
    renderApp();

    await screen.findByRole('heading', { name: 'Sign in' });
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Invalid login credentials');
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy();
  });

  it('asks new users to confirm their email after signing up', async () => {
    renderApp();

    await screen.findByRole('heading', { name: 'Sign in' });
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeTruthy();

    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect((await screen.findByRole('status')).textContent).toMatch(`confirmation link to ${EMAIL}`);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(fakeAuth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: EMAIL, password: PASSWORD }));
  });

  it('signs out from the sidebar', async () => {
    fakeAuth.setSession({ user: { email: EMAIL } });
    renderApp();

    await screen.findByRole('navigation', { name: 'Document directory' });
    expect(screen.getByText(EMAIL)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(fakeAuth.signOut).toHaveBeenCalled();
  });
});
