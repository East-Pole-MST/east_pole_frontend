
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { documentService } from '../services/documentService.js';

function DocumentWorkspace({ session }) {
    const [documents, setDocuments] = useState([]);
    const [selectedId, setSelectedId] = useState(null);

    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    useEffect(() => {
        let active = true;

        documentService.list()
            .then(data => {
                if (active) setDocuments(data);
            })
            .catch(error => {
                if (active) setError(error.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    async function runAction(action) {
        setBusy(true);
        setError('');
        setMessage('');

        try {
            await action();
        } catch (error) {
            setError(error.message);
        } finally {
            setBusy(false);
        }
    }

    function clearForm() {
        setSelectedId(null);
        setTitle('');
        setContent('');
    }

    async function refresh() {
        await runAction(async () => {
            const data = await documentService.list();
            setDocuments(data);
            setMessage('Documents refreshed');
        });
    }

    async function handleCreate() {
        await runAction(async () => {
            const document = await documentService.create({
                title,
                content,
            });

            setDocuments(previous => [
                document,
                ...previous,
            ]);

            setSelectedId(document.id);
            setTitle(document.title);
            setContent(document.content);

            setMessage('Document created successfully');
        });
    }

    async function handleRead(id) {
        await runAction(async () => {
            const document = await documentService.get(id);

            setSelectedId(document.id);
            setTitle(document.title);
            setContent(document.content);

            setMessage('Document retrieved successfully');
        });
    }

    async function handleUpdate() {
        await runAction(async () => {
            const document = await documentService.update(
                selectedId,
                { title, content }
            );

            setDocuments(previous =>
                previous.map(item =>
                    item.id === document.id ? document : item
                )
            );

            setTitle(document.title);
            setContent(document.content);

            setMessage('Document updated successfully');
        });
    }

    async function handleDelete() {
        await runAction(async () => {
            await documentService.delete(selectedId);

            setDocuments(previous =>
                previous.filter(item => item.id !== selectedId)
            );

            clearForm();
            setMessage('Document deleted successfully');
        });
    }

    async function handleLogout() {
        await runAction(async () => {
            const { error } = await supabase.auth.signOut();

            if (error) throw error;
        });
    }

    const disabled = busy || loading;

    return (
        <>
            <p>Signed in as: {session.user.email}</p>

            <button onClick={handleLogout} disabled={busy}>
                Sign out
            </button>

            <hr />

            <h2>Document operations</h2>

            <label htmlFor="document-title">
                Document title
            </label>

            <input
                id="document-title"
                value={title}
                onChange={e => setTitle(e.target.value)}
                disabled={disabled}
            />

            <label htmlFor="document-content">
                Document content
            </label>

            <textarea
                id="document-content"
                value={content}
                onChange={e => setContent(e.target.value)}
                rows={6}
                disabled={disabled}
            />

            {selectedId && (
                <p data-testid="selected-id">
                    Document ID: {selectedId}
                </p>
            )}

            <div className="integration-actions">
                <button
                    onClick={handleCreate}
                    disabled={disabled}
                >
                    Create
                </button>

                <button
                    onClick={handleUpdate}
                    disabled={disabled || !selectedId}
                >
                    Update
                </button>

                <button
                    onClick={handleDelete}
                    disabled={disabled || !selectedId}
                >
                    Delete
                </button>

                <button
                    onClick={clearForm}
                    disabled={disabled}
                >
                    Clear
                </button>

                <button
                    onClick={refresh}
                    disabled={disabled}
                >
                    Refresh
                </button>
            </div>

            {(loading || busy) && (
                <p role="status">Loading...</p>
            )}

            {error && <p role="alert">{error}</p>}
            {message && <p role="status">{message}</p>}

            <hr />

            <h2>My documents</h2>

            {!loading && documents.length === 0 && (
                <p>No documents found.</p>
            )}

            <ul>
                {documents.map(document => (
                    <li key={document.id}>
                        <button
                            onClick={() => handleRead(document.id)}
                            disabled={disabled}
                        >
                            Open {document.title}
                        </button>
                    </li>
                ))}
            </ul>
        </>
    );
}

export default function IntegrationTestPage() {
    const [session, setSession] = useState(null);
    const [initializing, setInitializing] = useState(true);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(
            (_event, currentSession) => {
                setSession(currentSession);
                setInitializing(false);
            }
        );

        return () => subscription.unsubscribe();
    }, []);

    async function handleLogin(event) {
        event.preventDefault();
        setBusy(true);
        setError('');

        try {
            const { error } =
                await supabase.auth.signInWithPassword({
                    email,
                    password,
                });

            if (error) throw error;

            setPassword('');
        } catch (error) {
            setError(error.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="integration-page">
            <h1>East Pole Integration Test</h1>

            <p>
                Authenticated frontend, backend and
                PostgreSQL integration.
            </p>

            {initializing ? (
                <p role="status">Loading session...</p>
            ) : session ? (
                <DocumentWorkspace
                    key={session.user.id}
                    session={session}
                />
            ) : (
                <form onSubmit={handleLogin}>
                    <label htmlFor="email">Email</label>

                    <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        required
                    />

                    <label htmlFor="password">Password</label>

                    <input
                        id="password"
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                    />

                    <button disabled={busy}>
                        {busy ? 'Signing in...' : 'Sign in'}
                    </button>

                    {error && <p role="alert">{error}</p>}
                </form>
            )}
        </section>
    );
}
