import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
      session = { user: { id: USER_ID, email } };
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

// A stand-in for the `documents` and `folders` tables and the delete_folder
// database function, supporting the query chains that src/services/ uses.
// Row-Level Security isn't modelled: every row belongs to the signed-in test user.
const fakeDb = vi.hoisted(() => {
  let tables = { documents: [], folders: [], bookmarks: [] };
  let nextId = 1;
  const failures = {};

  function takeFailure(op) {
    const failure = failures[op];
    delete failures[op];
    return failure;
  }

  function run(table, query) {
    const failure = takeFailure(query.op);
    if (failure) return { data: null, error: failure };

    const matches = (row) => query.filters.every(([column, value]) => row[column] === value);
    let result;
    if (query.op === 'insert') {
      const row = { id: `${table}-new-${nextId++}`, created_at: new Date().toISOString(), ...query.values };
      tables[table].push(row);
      result = [row];
    } else if (query.op === 'update') {
      result = tables[table].filter(matches);
      result.forEach((row) => Object.assign(row, query.values));
    } else if (query.op === 'delete') {
      result = tables[table].filter(matches);
      tables[table] = tables[table].filter((row) => !matches(row));
    } else {
      result = tables[table].filter(matches).sort((a, b) => a.created_at.localeCompare(b.created_at));
    }

    // Like PostgREST, return only the columns asked for. A column the seed rows leave
    // out (such as starred_at) still exists in the database, so it comes back as null.
    const columns = query.columns === '*' ? null : query.columns.split(',').map((column) => column.trim());
    result = result.map((row) =>
      columns ? Object.fromEntries(columns.map((column) => [column, row[column] ?? null])) : { ...row },
    );
    if (query.mode === 'single') {
      return result.length === 1
        ? { data: result[0], error: null }
        : { data: null, error: { code: 'PGRST116', message: 'Expected one row' } };
    }
    if (query.mode === 'maybe') return { data: result[0] ?? null, error: null };
    return { data: result, error: null };
  }

  // Same steps as the delete_folder function in east_pole_backend's migrations.
  function deleteFolder(id) {
    const failure = takeFailure('rpc');
    if (failure) return { data: null, error: failure };

    const folder = tables.folders.find((row) => row.id === id);
    if (!folder) return { data: null, error: { code: 'P0002', message: 'Folder does not exist' } };
    tables.documents.forEach((row) => {
      if (row.folder_id === id) row.folder_id = folder.parent_id;
    });
    tables.folders.forEach((row) => {
      if (row.parent_id === id) row.parent_id = folder.parent_id;
    });
    tables.folders = tables.folders.filter((row) => row.id !== id);
    return { data: null, error: null };
  }

  return {
    reset(seed) {
      tables = {
        documents: seed.documents.map((row) => ({ ...row })),
        folders: seed.folders.map((row) => ({ ...row })),
        bookmarks: (seed.bookmarks ?? []).map((row) => ({ ...row })),
      };
      nextId = 1;
      Object.keys(failures).forEach((op) => delete failures[op]);
    },
    rows: (table = 'documents') => tables[table],
    row: (table, id) => tables[table].find((row) => row.id === id),
    // Makes the next call of this kind fail: 'select', 'insert', 'update', 'delete' or 'rpc'.
    failNext(op) {
      failures[op] = { message: 'Network request failed' };
    },
    from: vi.fn((table) => {
      const query = { op: 'select', columns: '*', values: null, filters: [], mode: 'many' };
      const builder = {
        select: (columns = '*') => Object.assign(query, { columns }) && builder,
        order: () => builder,
        eq: (column, value) => {
          query.filters.push([column, value]);
          return builder;
        },
        insert: (values) => Object.assign(query, { op: 'insert', values }) && builder,
        update: (values) => Object.assign(query, { op: 'update', values }) && builder,
        delete: () => Object.assign(query, { op: 'delete' }) && builder,
        single: () => Object.assign(query, { mode: 'single' }) && builder,
        maybeSingle: () => Object.assign(query, { mode: 'maybe' }) && builder,
        then: (resolve, reject) => Promise.resolve().then(() => run(table, query)).then(resolve, reject),
      };
      return builder;
    }),
    rpc: vi.fn(async (name, args) => {
      if (name !== 'delete_folder') throw new Error(`Unexpected rpc ${name}`);
      return deleteFolder(args.target_folder_id);
    }),
  };
});

// A stand-in for Supabase Storage's private "attachments" bucket: files are kept in
// memory, and signed URLs look like https://storage.test/<path>?token=signed.
// Storage policies aren't modelled: every file belongs to the signed-in test user.
const fakeStorage = vi.hoisted(() => {
  let files = [];
  let nextId = 1;
  const failures = {};
  const takeFailure = (op) => {
    const failure = failures[op];
    delete failures[op];
    return failure;
  };

  const bucket = {
    list: vi.fn(async (folder) => {
      const failure = takeFailure('list');
      if (failure) return { data: null, error: failure };
      const items = files
        .filter((file) => file.path.startsWith(`${folder}/`) && !file.path.slice(folder.length + 1).includes('/'))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((file) => ({ id: file.id, name: file.path.slice(folder.length + 1), created_at: file.created_at }));
      return { data: items, error: null };
    }),
    upload: vi.fn(async (path, file, options) => {
      const failure = takeFailure('upload');
      if (failure) return { data: null, error: failure };
      if (files.some((existing) => existing.path === path)) {
        return { data: null, error: { message: 'The resource already exists' } };
      }
      files.push({
        id: `file-${nextId}`,
        path,
        type: options?.contentType,
        created_at: new Date(Date.UTC(2026, 11, 8, 12, 0, nextId++)).toISOString(),
      });
      return { data: { path }, error: null };
    }),
    createSignedUrls: vi.fn(async (paths) => {
      const failure = takeFailure('sign');
      if (failure) return { data: null, error: failure };
      const data = paths.map((path) =>
        files.some((file) => file.path === path)
          ? { path, signedUrl: `https://storage.test/${path}?token=signed`, error: null }
          : { path, signedUrl: null, error: 'Object not found' },
      );
      return { data, error: null };
    }),
    remove: vi.fn(async (paths) => {
      const failure = takeFailure('remove');
      if (failure) return { data: null, error: failure };
      const removed = files.filter((file) => paths.includes(file.path));
      files = files.filter((file) => !paths.includes(file.path));
      return { data: removed.map((file) => ({ name: file.path })), error: null };
    }),
  };

  return {
    reset(seed = []) {
      files = seed.map((file) => ({ ...file }));
      nextId = 1;
      Object.keys(failures).forEach((op) => delete failures[op]);
    },
    files: () => files,
    // Makes the next call of this kind fail: 'list', 'upload', 'sign' or 'remove'.
    failNext(op) {
      failures[op] = { message: 'Network request failed' };
    },
    bucket,
    from: vi.fn(() => bucket),
  };
});

vi.mock('./utils/supabase.js', () => ({
  supabase: { auth: fakeAuth, from: fakeDb.from, rpc: fakeDb.rpc, storage: { from: fakeStorage.from } },
}));

const USER_ID = '7d3c1f9e-0000-4000-8000-000000000001';
const EMAIL = 'writer@example.com';
const PASSWORD = 'correct horse battery';

const WELCOME = {
  id: 'doc-welcome',
  owner_id: USER_ID,
  title: 'Welcome to East Pole',
  content: 'East Pole is a quiet place to write.',
  template: 'onboarding',
  folder_id: null,
  created_at: '2026-12-01T09:00:00.000Z',
};

const GARDEN = {
  id: 'doc-garden',
  owner_id: USER_ID,
  title: 'Garden plan',
  content: '## Spring\n\n- Prepare the raised beds\n- Plant herbs near the kitchen',
  template: null,
  folder_id: null,
  created_at: '2026-12-02T09:00:00.000Z',
};

const WRITING = {
  id: 'folder-writing',
  owner_id: USER_ID,
  name: 'Writing',
  parent_id: null,
  created_at: '2026-12-01T08:00:00.000Z',
};

const DRAFTS = {
  id: 'folder-drafts',
  owner_id: USER_ID,
  name: 'Drafts',
  parent_id: WRITING.id,
  created_at: '2026-12-01T08:30:00.000Z',
};

const MORNING = {
  id: 'doc-morning',
  owner_id: USER_ID,
  title: 'Morning pages',
  content: 'A quiet place to begin.',
  template: null,
  folder_id: WRITING.id,
  created_at: '2026-12-03T09:00:00.000Z',
};

// Long enough for the autosave delay plus the save itself.
const SAVE_TIMEOUT = { timeout: 3000 };

beforeEach(() => {
  // jsdom has no layout; ProseMirror asks for rectangles when it scrolls the cursor
  // into view (for example after inserting an image).
  const emptyRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: function* () {} });
  const emptyRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
  Range.prototype.getClientRects = emptyRects;
  Range.prototype.getBoundingClientRect = emptyRect;
  Element.prototype.getClientRects = emptyRects;
  fakeAuth.setSession(null);
  fakeDb.reset({ documents: [WELCOME, GARDEN, MORNING], folders: [WRITING, DRAFTS] });
  fakeStorage.reset();
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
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

function directory() {
  return within(screen.getByRole('navigation', { name: 'Document directory' }));
}

// The sidebar list item for a folder, which holds everything inside it.
function folderItem(name) {
  return within(directory().getByRole('link', { name }).closest('li'));
}

async function openDocument(title) {
  fireEvent.click(await screen.findByRole('link', { name: title }));
  return screen.findByLabelText('Title');
}

describe('document workspace', () => {
  beforeEach(() => {
    fakeAuth.setSession({ user: { id: USER_ID, email: EMAIL } });
  });

  it("lists the user's documents from the database in the directory", async () => {
    renderApp();

    expect(await screen.findByRole('link', { name: 'Welcome to East Pole' })).toBeTruthy();
    expect(directory().getByRole('link', { name: 'Garden plan' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(fakeDb.from).toHaveBeenCalledWith('documents');
  });

  it('opens a document and renders its Markdown', async () => {
    renderApp();

    const title = await openDocument('Garden plan');

    expect(title.value).toBe('Garden plan');
    expect(await screen.findByRole('heading', { name: 'Spring' })).toBeTruthy();
    expect(screen.getByText('Prepare the raised beds')).toBeTruthy();
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
  });

  it('does not save a document just because it was opened', async () => {
    // Garden plan ends in a list, after which the editor adds an empty paragraph of its
    // own. Loading the bookmarks redraws the editor, and that must not count as an edit.
    fakeDb.rows('bookmarks').push({
      id: 'bookmark-1',
      document_id: GARDEN.id,
      owner_id: USER_ID,
      anchor_offset: 7,
      anchor_text: 'Prepare',
      anchor_prefix: '',
      label: 'Beds',
      created_at: '2026-01-01T00:00:00Z',
    });
    renderApp();
    await openDocument('Garden plan');

    expect(await screen.findByRole('button', { name: 'Beds' })).toBeTruthy();
    // Longer than the autosave delay.
    await new Promise((resolve) => setTimeout(resolve, 1000));

    expect(screen.getByText('Saved')).toBeTruthy();
    expect(fakeDb.row('documents', GARDEN.id).content).toBe(GARDEN.content);
  });

  it('saves title changes to the database and updates the directory right away', async () => {
    renderApp();
    const title = await openDocument('Garden plan');

    fireEvent.change(title, { target: { value: 'Summer garden' } });

    expect(directory().getByRole('link', { name: 'Summer garden' })).toBeTruthy();
    expect(screen.getByText('Unsaved changes')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy(), SAVE_TIMEOUT);
    expect(fakeDb.rows().find((row) => row.id === GARDEN.id).title).toBe('Summer garden');
  });

  it('keeps unsaved changes and saves them on retry after a failed save', async () => {
    renderApp();
    const title = await openDocument('Garden plan');
    fakeDb.failNext('update');

    fireEvent.change(title, { target: { value: 'Summer garden' } });

    const alert = await screen.findByRole('alert', {}, SAVE_TIMEOUT);
    expect(alert.textContent).toMatch("Couldn't save your changes.");
    expect(fakeDb.rows().find((row) => row.id === GARDEN.id).title).toBe('Garden plan');

    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(fakeDb.rows().find((row) => row.id === GARDEN.id).title).toBe('Summer garden');
  });

  it('creates a new document and opens it', async () => {
    renderApp();
    await screen.findByRole('link', { name: 'Garden plan' });

    fireEvent.click(screen.getByRole('button', { name: '+ New document' }));

    expect((await screen.findByLabelText('Title')).value).toBe('Untitled');
    expect(directory().getByRole('link', { name: 'Untitled' })).toBeTruthy();
    expect(fakeDb.rows()).toHaveLength(4);
    expect(fakeDb.rows()[3]).toMatchObject({ owner_id: USER_ID, title: 'Untitled', content: '', folder_id: null });
  });

  it('deletes a document after the writer confirms', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderApp();
    await openDocument('Garden plan');

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(window.confirm).toHaveBeenCalledWith('Delete "Garden plan"? This can\'t be undone.');
    expect(directory().queryByRole('link', { name: 'Garden plan' })).toBeNull();
    expect(fakeDb.rows().map((row) => row.id)).toEqual([WELCOME.id, MORNING.id]);
  });

  it('keeps the document when the writer cancels the delete', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderApp();
    await openDocument('Garden plan');

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(screen.getByLabelText('Title').value).toBe('Garden plan');
    expect(fakeDb.rows()).toHaveLength(3);
  });

  it("says so when a document doesn't exist", async () => {
    renderApp('/documents/doc-that-was-deleted');

    expect(await screen.findByRole('heading', { name: 'Document not found' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
  });

  it('offers to retry when the documents fail to load', async () => {
    fakeDb.failNext('select');
    renderApp();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch("Couldn't load your documents.");

    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('link', { name: 'Garden plan' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('opens and closes the navigation on small screens', async () => {
    renderApp();
    const sidebar = await screen.findByRole('complementary', { name: 'Main sidebar' });
    const toggle = screen.getByRole('button', { name: 'Open navigation' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(sidebar.className).toContain('sidebar-open');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    // Choosing a document closes the menu
    fireEvent.click(await screen.findByRole('link', { name: 'Garden plan' }));
    expect(sidebar.className).not.toContain('sidebar-open');
    expect((await screen.findByLabelText('Title')).value).toBe('Garden plan');

    // Escape closes it too, and returns focus to the menu button
    fireEvent.click(toggle);
    fireEvent.keyDown(sidebar, { key: 'Escape' });
    expect(sidebar.className).not.toContain('sidebar-open');
    expect(document.activeElement).toBe(toggle);
  });

  it('shows the documents landing page from the directory root', async () => {
    renderApp();
    await openDocument('Garden plan');

    fireEvent.click(screen.getByRole('link', { name: 'My documents' }));

    expect(screen.getByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(screen.getByText(/Select a document from the directory/)).toBeTruthy();
  });
});

describe('folders', () => {
  beforeEach(() => {
    fakeAuth.setSession({ user: { id: USER_ID, email: EMAIL } });
  });

  it('shows folders in the directory with their contents nested inside', async () => {
    renderApp();
    await screen.findByRole('link', { name: 'Writing' });

    expect(folderItem('Writing').getByRole('link', { name: 'Morning pages' })).toBeTruthy();
    expect(folderItem('Writing').getByRole('link', { name: 'Drafts' })).toBeTruthy();
    expect(folderItem('Writing').queryByRole('link', { name: 'Garden plan' })).toBeNull();
    expect(fakeDb.from).toHaveBeenCalledWith('folders');
  });

  it('collapses and expands a folder in the directory', async () => {
    renderApp();
    await screen.findByRole('link', { name: 'Morning pages' });

    fireEvent.click(screen.getByRole('button', { name: 'Collapse Writing' }));
    expect(directory().queryByRole('link', { name: 'Morning pages' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Expand Writing' }));
    expect(directory().getByRole('link', { name: 'Morning pages' })).toBeTruthy();
  });

  it('opens a folder page listing what is inside', async () => {
    renderApp();

    fireEvent.click(await screen.findByRole('link', { name: 'Writing' }));

    expect((await screen.findByLabelText('Folder name')).value).toBe('Writing');
    const contents = within(screen.getByRole('list', { name: 'In this folder' }));
    expect(contents.getByRole('link', { name: 'Drafts' })).toBeTruthy();
    expect(contents.getByRole('link', { name: 'Morning pages' })).toBeTruthy();
  });

  it('creates a folder from the sidebar and saves its new name', async () => {
    renderApp();
    await screen.findByRole('link', { name: 'Writing' });

    fireEvent.click(screen.getByRole('button', { name: '+ New folder' }));

    const name = await screen.findByLabelText('Folder name');
    expect(name.value).toBe('New folder');
    expect(fakeDb.rows('folders')[2]).toMatchObject({ owner_id: USER_ID, name: 'New folder', parent_id: null });

    fireEvent.change(name, { target: { value: 'Recipes' } });

    expect(directory().getByRole('link', { name: 'Recipes' })).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy(), SAVE_TIMEOUT);
    expect(fakeDb.rows('folders')[2].name).toBe('Recipes');
  });

  it('creates a document inside a folder', async () => {
    renderApp();
    fireEvent.click(await screen.findByRole('link', { name: 'Writing' }));

    fireEvent.click(await screen.findByRole('button', { name: '+ New document here' }));

    expect((await screen.findByLabelText('Title')).value).toBe('Untitled');
    expect(fakeDb.rows()[3]).toMatchObject({ title: 'Untitled', folder_id: WRITING.id });
    expect(folderItem('Writing').getByRole('link', { name: 'Untitled' })).toBeTruthy();
  });

  it('moves a document into a folder', async () => {
    renderApp();
    await openDocument('Garden plan');

    fireEvent.change(screen.getByLabelText('Folder'), { target: { value: DRAFTS.id } });

    expect(folderItem('Drafts').getByRole('link', { name: 'Garden plan' })).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy(), SAVE_TIMEOUT);
    expect(fakeDb.row('documents', GARDEN.id).folder_id).toBe(DRAFTS.id);
  });

  it('only offers places a folder can move to', async () => {
    renderApp();
    fireEvent.click(await screen.findByRole('link', { name: 'Writing' }));

    const optionLabels = () =>
      within(screen.getByLabelText('Inside'))
        .getAllByRole('option')
        .map((option) => option.textContent);

    // A folder can't go inside itself or its own subfolders.
    await screen.findByLabelText('Inside');
    expect(optionLabels()).toEqual(['My documents']);

    fireEvent.click(directory().getByRole('link', { name: 'Drafts' }));
    await waitFor(() => expect(screen.getByLabelText('Folder name').value).toBe('Drafts'));
    expect(optionLabels()).toEqual(['My documents', 'Writing']);
  });

  it('deletes a folder and moves what was inside up a level', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderApp();
    fireEvent.click(await screen.findByRole('link', { name: 'Writing' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Delete folder' }));

    expect(await screen.findByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(window.confirm).toHaveBeenCalledWith(
      'Delete the folder "Writing"? Everything in it moves to "My documents". No documents are deleted.',
    );
    expect(fakeDb.rpc).toHaveBeenCalledWith('delete_folder', { target_folder_id: WRITING.id });
    expect(directory().queryByRole('link', { name: 'Writing' })).toBeNull();
    expect(directory().getByRole('link', { name: 'Morning pages' })).toBeTruthy();
    expect(fakeDb.row('documents', MORNING.id).folder_id).toBeNull();
    expect(fakeDb.row('folders', DRAFTS.id).parent_id).toBeNull();
  });

  it('keeps the folder when deleting it fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fakeDb.failNext('rpc');
    renderApp();
    fireEvent.click(await screen.findByRole('link', { name: 'Writing' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Delete folder' }));

    expect((await screen.findByRole('alert')).textContent).toMatch("Couldn't delete this folder.");
    expect(directory().getByRole('link', { name: 'Writing' })).toBeTruthy();
    expect(fakeDb.row('folders', WRITING.id)).toBeTruthy();
  });
});

describe('starred documents', () => {
  beforeEach(() => {
    fakeAuth.setSession({ user: { id: USER_ID, email: EMAIL } });
  });

  // The "Starred" group at the top of the directory, with its shortcuts.
  function starredGroup() {
    return within(directory().getByRole('button', { name: 'Starred' }).closest('li'));
  }

  function shortcutNames() {
    return starredGroup()
      .queryAllByRole('link')
      .map((link) => link.textContent);
  }

  it('shows an empty Starred group until a document is starred', async () => {
    renderApp();
    await screen.findByRole('link', { name: 'Garden plan' });

    expect(starredGroup().getByText('Star a document to keep a shortcut to it here.')).toBeTruthy();
    expect(shortcutNames()).toEqual([]);
  });

  it('stars a document from the sidebar without moving it out of its folder', async () => {
    renderApp();
    await screen.findByRole('link', { name: 'Morning pages' });
    const star = directory().getByRole('button', { name: 'Star Morning pages' });
    expect(star.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(star);

    expect(shortcutNames()).toEqual(['Morning pages']);
    expect(folderItem('Writing').getByRole('link', { name: 'Morning pages' })).toBeTruthy();
    expect(star.getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(fakeDb.row('documents', MORNING.id).starred_at).toEqual(expect.any(String)));
    expect(fakeDb.row('documents', MORNING.id).folder_id).toBe(WRITING.id);
  });

  it('stars and unstars the open document from the button at the top right', async () => {
    renderApp();
    await openDocument('Garden plan');
    const button = screen.getByRole('button', { name: 'Star' });
    expect(button.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(button);

    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(shortcutNames()).toEqual(['Garden plan']);
    await waitFor(() => expect(fakeDb.row('documents', GARDEN.id).starred_at).toEqual(expect.any(String)));

    fireEvent.click(button);

    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(shortcutNames()).toEqual([]);
    await waitFor(() => expect(fakeDb.row('documents', GARDEN.id).starred_at).toBeNull());
    expect(directory().getByRole('link', { name: 'Garden plan' })).toBeTruthy();
  });

  it('keeps the document page and the sidebar in step', async () => {
    renderApp();
    await openDocument('Garden plan');

    fireEvent.click(directory().getByRole('button', { name: 'Star Garden plan' }));

    expect(screen.getByRole('button', { name: 'Star' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('lists shortcuts in the order they were starred and opens the document from one', async () => {
    fakeDb.row('documents', GARDEN.id).starred_at = '2026-12-05T09:00:00.000Z';
    fakeDb.row('documents', MORNING.id).starred_at = '2026-12-04T09:00:00.000Z';
    renderApp();
    await screen.findByRole('link', { name: 'Welcome to East Pole' });

    expect(shortcutNames()).toEqual(['Morning pages', 'Garden plan']);

    fireEvent.click(starredGroup().getByRole('link', { name: 'Garden plan' }));

    expect((await screen.findByLabelText('Title')).value).toBe('Garden plan');
    expect(screen.getByRole('button', { name: 'Star' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('unstars a document from its shortcut and keeps the document', async () => {
    fakeDb.row('documents', GARDEN.id).starred_at = '2026-12-05T09:00:00.000Z';
    renderApp();
    await screen.findByRole('link', { name: 'Welcome to East Pole' });

    fireEvent.click(starredGroup().getByRole('button', { name: 'Star Garden plan' }));

    expect(shortcutNames()).toEqual([]);
    expect(directory().getByRole('link', { name: 'Garden plan' })).toBeTruthy();
    await waitFor(() => expect(fakeDb.row('documents', GARDEN.id).starred_at).toBeNull());
    expect(fakeDb.row('documents', GARDEN.id)).toBeTruthy();
  });

  it('puts the star back and says so when saving a star fails', async () => {
    fakeDb.failNext('update');
    renderApp();
    await screen.findByRole('link', { name: 'Garden plan' });

    fireEvent.click(directory().getByRole('button', { name: 'Star Garden plan' }));

    expect((await screen.findByRole('alert')).textContent).toMatch("Couldn't update the star.");
    expect(directory().getByRole('button', { name: 'Star Garden plan' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(shortcutNames()).toEqual([]);
    expect(fakeDb.row('documents', GARDEN.id).starred_at ?? null).toBeNull();
  });

  it('says so on the document page when saving a star fails', async () => {
    renderApp();
    await openDocument('Garden plan');
    fakeDb.failNext('update');

    fireEvent.click(screen.getByRole('button', { name: 'Star' }));

    expect((await screen.findByRole('alert')).textContent).toMatch("Couldn't update the star.");
    expect(screen.getByRole('button', { name: 'Star' }).getAttribute('aria-pressed')).toBe('false');
  });
});

describe('document backgrounds', () => {
  const BEACH = { id: 'file-beach', path: `${USER_ID}/backgrounds/1a2b3c4d-beach.jpg`, created_at: '2026-12-06T09:00:00.000Z' };

  beforeEach(() => {
    fakeAuth.setSession({ user: { id: USER_ID, email: EMAIL } });
  });

  // The image behind the document, or null when there is none.
  function backdropImage() {
    return document.querySelector('.document-backdrop')?.style.backgroundImage ?? null;
  }

  async function openPicker() {
    fireEvent.click(screen.getByRole('button', { name: 'Background' }));
    return within(await screen.findByRole('dialog', { name: 'Background' }));
  }

  it('sets an example photo as the background and saves it', async () => {
    renderApp();
    await openDocument('Garden plan');
    expect(backdropImage()).toBeNull();

    const picker = await openPicker();
    fireEvent.click(picker.getByRole('button', { name: 'Calm sea' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(backdropImage()).toMatch('calm-sea');
    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy(), SAVE_TIMEOUT);
    expect(fakeDb.row('documents', GARDEN.id).background_image).toBe('stock:calm-sea');
  });

  it('shows the saved background when the document opens, and removes it', async () => {
    fakeDb.row('documents', GARDEN.id).background_image = 'stock:fjord';
    renderApp();
    await openDocument('Garden plan');
    expect(backdropImage()).toMatch('fjord');

    const picker = await openPicker();
    expect(picker.getByRole('button', { name: 'Fjord' }).getAttribute('aria-pressed')).toBe('true');
    expect(picker.getByRole('button', { name: 'No background' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(picker.getByRole('button', { name: 'No background' }));

    expect(backdropImage()).toBeNull();
    await waitFor(() => expect(fakeDb.row('documents', GARDEN.id).background_image).toBeNull(), SAVE_TIMEOUT);
  });

  it('uploads an image to the user’s own folder and uses it as the background', async () => {
    renderApp();
    await openDocument('Garden plan');
    const picker = await openPicker();
    expect(await picker.findByText('Images you upload appear here.')).toBeTruthy();

    const file = new File(['png bytes'], 'Beach Photo (2).PNG', { type: 'image/png' });
    fireEvent.change(picker.getByLabelText('Upload an image'), { target: { files: [file] } });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const [uploaded] = fakeStorage.files();
    expect(uploaded.path).toMatch(new RegExp(`^${USER_ID}/backgrounds/[0-9a-f]{8}-beach-photo-2\\.png$`));
    expect(uploaded.type).toBe('image/png');
    await waitFor(() => expect(backdropImage()).toMatch(`https://storage.test/${uploaded.path}`));
    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy(), SAVE_TIMEOUT);
    expect(fakeDb.row('documents', GARDEN.id).background_image).toBe(`upload:${uploaded.path}`);

    const reopened = await openPicker();
    expect((await reopened.findByRole('button', { name: 'beach photo 2' })).getAttribute('aria-pressed')).toBe('true');
  });

  it('refuses files that are not images or are too large, without uploading them', async () => {
    renderApp();
    await openDocument('Garden plan');
    const picker = await openPicker();
    const input = picker.getByLabelText('Upload an image');

    fireEvent.change(input, { target: { files: [new File(['%PDF'], 'notes.pdf', { type: 'application/pdf' })] } });
    expect(picker.getByRole('alert').textContent).toBe('Only PNG, JPEG, WebP and GIF images can be uploaded.');

    const huge = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [huge] } });
    expect(picker.getByRole('alert').textContent).toBe('That image is too large. Use one under 5 MB.');

    expect(fakeStorage.bucket.upload).not.toHaveBeenCalled();
    expect(backdropImage()).toBeNull();
  });

  it('says so when an upload fails and leaves the background as it was', async () => {
    renderApp();
    await openDocument('Garden plan');
    const picker = await openPicker();
    fakeStorage.failNext('upload');

    const file = new File(['png bytes'], 'beach.png', { type: 'image/png' });
    fireEvent.change(picker.getByLabelText('Upload an image'), { target: { files: [file] } });

    expect((await picker.findByRole('alert')).textContent).toMatch("Couldn't upload that image.");
    expect(screen.getByRole('dialog', { name: 'Background' })).toBeTruthy();
    expect(backdropImage()).toBeNull();
    expect(fakeDb.row('documents', GARDEN.id).background_image ?? null).toBeNull();
  });

  it('deletes one of the user’s images and takes it off every document that used it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fakeStorage.reset([BEACH]);
    fakeDb.row('documents', GARDEN.id).background_image = `upload:${BEACH.path}`;
    fakeDb.row('documents', MORNING.id).background_image = `upload:${BEACH.path}`;
    renderApp();
    await openDocument('Garden plan');
    await waitFor(() => expect(backdropImage()).toMatch(`https://storage.test/${BEACH.path}`));

    const picker = await openPicker();
    expect((await picker.findByRole('button', { name: 'beach' })).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(picker.getByRole('button', { name: 'Delete beach' }));

    await waitFor(() => expect(picker.queryByRole('button', { name: 'beach' })).toBeNull());
    expect(window.confirm).toHaveBeenCalledWith('Delete "beach"? Documents that use it go back to no background.');
    expect(fakeStorage.files()).toEqual([]);
    expect(backdropImage()).toBeNull();
    await waitFor(() => expect(fakeDb.row('documents', MORNING.id).background_image).toBeNull());
    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy(), SAVE_TIMEOUT);
    expect(fakeDb.row('documents', GARDEN.id).background_image).toBeNull();
  });

  it('opens the document without a background when its image can no longer be found', async () => {
    fakeDb.row('documents', GARDEN.id).background_image = `upload:${USER_ID}/backgrounds/0000aaaa-gone.png`;
    renderApp();
    await openDocument('Garden plan');

    await waitFor(() => expect(fakeStorage.bucket.createSignedUrls).toHaveBeenCalled());
    expect(backdropImage()).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Spring' })).toBeTruthy();
  });

  it('closes the picker with Escape without changing anything', async () => {
    renderApp();
    await openDocument('Garden plan');
    await openPicker();

    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Background' }), { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(fakeDb.row('documents', GARDEN.id).background_image ?? null).toBeNull();
  });
});

describe('images in documents', () => {
  const BEDS = { id: 'file-beds', path: `${USER_ID}/images/1a2b3c4d-raised-beds.png`, created_at: '2026-12-06T09:00:00.000Z' };
  const IMAGE_PATH = new RegExp(`^${USER_ID}/images/[0-9a-f]{8}-flowers\\.png$`);

  beforeEach(() => {
    fakeAuth.setSession({ user: { id: USER_ID, email: EMAIL } });
  });

  function editorImages() {
    return Array.from(screen.getByLabelText('Document content').querySelectorAll('img'));
  }

  const png = (name = 'Flowers.png') => new File(['png bytes'], name, { type: 'image/png' });

  it('uploads an image, puts it in the text, and saves a lasting reference to it', async () => {
    renderApp();
    await openDocument('Garden plan');

    fireEvent.change(screen.getByLabelText('Insert image'), { target: { files: [png()] } });

    expect(screen.getByRole('status').textContent).toBe('Uploading image…');
    await waitFor(() => expect(editorImages()).toHaveLength(1));
    const [uploaded] = fakeStorage.files();
    expect(uploaded.path).toMatch(IMAGE_PATH);
    const [image] = editorImages();
    await waitFor(() => expect(image.getAttribute('src')).toBe(`https://storage.test/${uploaded.path}?token=signed`));
    expect(image.getAttribute('alt')).toBe('flowers');

    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy(), SAVE_TIMEOUT);
    const saved = fakeDb.row('documents', GARDEN.id).content;
    expect(saved).toContain('- Plant herbs near the kitchen');
    expect(saved.trim().endsWith(`![flowers](upload:${uploaded.path})`)).toBe(true);
    expect(saved).not.toContain('storage.test');
  });

  it('shows the images a document already has', async () => {
    fakeStorage.reset([BEDS]);
    fakeDb.row('documents', GARDEN.id).content = `## Spring\n\n![raised beds](upload:${BEDS.path})\n\nPlant herbs.`;
    renderApp();
    await openDocument('Garden plan');

    await waitFor(() => expect(editorImages()[0]?.getAttribute('src')).toBe(`https://storage.test/${BEDS.path}?token=signed`));
    expect(editorImages()[0].getAttribute('alt')).toBe('raised beds');
    expect(screen.getByText('Plant herbs.')).toBeTruthy();
    expect(screen.getByText('Saved')).toBeTruthy();
  });

  it('pastes an image from the clipboard', async () => {
    renderApp();
    await openDocument('Garden plan');

    fireEvent.paste(screen.getByLabelText('Document content'), {
      clipboardData: { files: [png()], items: [], types: ['Files'], getData: () => '' },
    });

    await waitFor(() => expect(editorImages()).toHaveLength(1));
    expect(fakeStorage.files()[0].path).toMatch(IMAGE_PATH);
    await waitFor(() => expect(fakeDb.row('documents', GARDEN.id).content).toContain('](upload:'), SAVE_TIMEOUT);
  });

  it('marks an image that can no longer be opened instead of breaking the document', async () => {
    fakeDb.row('documents', GARDEN.id).content = `![old photo](upload:${USER_ID}/images/0000aaaa-gone.png)\n\nStill here.`;
    renderApp();
    await openDocument('Garden plan');

    await waitFor(() => expect(editorImages()[0]?.classList.contains('missing')).toBe(true));
    expect(editorImages()[0].getAttribute('src')).toBeNull();
    expect(editorImages()[0].getAttribute('alt')).toBe('old photo');
    expect(screen.getByText('Still here.')).toBeTruthy();
  });

  it('refuses files that are not supported images, without uploading them', async () => {
    renderApp();
    await openDocument('Garden plan');

    const svg = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' });
    fireEvent.change(screen.getByLabelText('Insert image'), { target: { files: [svg] } });

    expect(screen.getByRole('alert').textContent).toBe('Only PNG, JPEG, WebP and GIF images can be uploaded.');
    expect(fakeStorage.bucket.upload).not.toHaveBeenCalled();
    expect(editorImages()).toHaveLength(0);
  });

  it('says so when an upload fails and leaves the text as it was', async () => {
    renderApp();
    await openDocument('Garden plan');
    fakeStorage.failNext('upload');

    fireEvent.change(screen.getByLabelText('Insert image'), { target: { files: [png()] } });

    expect((await screen.findByRole('alert')).textContent).toMatch("Couldn't upload the image.");
    expect(editorImages()).toHaveLength(0);
    expect(fakeDb.row('documents', GARDEN.id).content).toBe(GARDEN.content);
  });

  it('keeps reading text from an image as a separate action', async () => {
    renderApp();
    await openDocument('Garden plan');

    fireEvent.click(screen.getByRole('button', { name: 'Read from image' }));

    expect(await screen.findByRole('dialog', { name: 'Read text from an image' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Import image' })).toBeNull();
  });
});

describe('authentication', () => {
  it('sends signed-out visitors to the sign-in page', async () => {
    renderApp('/documents/doc-garden');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Document directory' })).toBeNull();
  });

  it('signs in and returns to the page the visitor asked for', async () => {
    renderApp('/documents/doc-garden');

    await screen.findByRole('heading', { name: 'Sign in' });
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect((await screen.findByLabelText('Title')).value).toBe('Garden plan');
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
    fakeAuth.setSession({ user: { id: USER_ID, email: EMAIL } });
    renderApp();

    await screen.findByRole('navigation', { name: 'Document directory' });
    expect(screen.getByText(EMAIL)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(fakeAuth.signOut).toHaveBeenCalled();
  });
});
