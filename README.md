# East Pole

East Pole is the React frontend for a calm, straightforward text editor. Signed-in writers create, edit, rename and delete Markdown documents and organize them in folders. Everything is saved to their account in Supabase as they type.

## Requirements

- Node.js 20.19 or newer
- npm (included with Node.js)

## Getting started

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create your `.env` file in this folder (next to `vite.config.js`, not inside `src/`):

   ```sh
   cp .env.example .env
   ```

   Fill in `VITE_SUPABASE_PUBLISHABLE_KEY` from the team Discord or Supabase Dashboard → Project Settings → API Keys. Use the publishable key only. Never put the secret / service role key in this app.

3. Start the development server:

   ```sh
   npm run dev
   ```

   Vite prints the local URL. Restart it after changing `.env`, because Vite only reads that file at startup.

## Accounts and sign-in

The app uses Supabase Auth with email and password. Every page except `/login` needs a signed-in user, and signed-out visitors are sent to `/login`.

- **Creating an account:** choose **Create an account** on the sign-in page. Supabase sends a confirmation email, and you can sign in after opening its link.
- **Confirmation links:** the link returns to the address the app is running on. That address must be listed in Supabase Dashboard → Authentication → URL Configuration → **Redirect URLs** (for local development, `http://localhost:5173`). Otherwise Supabase sends people to the project's Site URL instead.
- **Code:** `src/auth/AuthProvider.jsx` holds the session and exposes `useAuth()` (`user`, `session`, `loading`, `signIn`, `signUp`, `signOut`). `src/auth/RequireAuth.jsx` guards the routes in `src/services/routes.jsx`.

Tests replace the Supabase client, including the `documents` table, with a fake (see `src/App.test.jsx`), so `npm test` needs no `.env` and never contacts Supabase.

## Documents

Documents are rows in the `documents` table in Supabase: a title and Markdown content, owned by the user who created them. Folders are rows in the `folders` table. The tables and their Row-Level Security rules are defined in `east_pole_backend`'s migrations, so the frontend only ever sees the signed-in user's own documents. A new account also gets a "Welcome to East Pole" document from the backend.

- **Opening:** the sidebar shows the user's folders and documents as a tree. In each folder, subfolders come first, then documents, each in the order they were created. Opening a document loads its content.
- **Saving:** changes to the title or text save automatically 0.8 seconds after typing stops. The page shows **Unsaved changes**, **Saving…** or **Saved**. If a save fails, the changes are kept and **Try again** sends them. Leaving a document saves whatever is still waiting, and closing the tab with unsaved changes asks first.
- **Creating and deleting:** **+ New document** in the sidebar creates an "Untitled" document and opens it. **Delete** on a document asks for confirmation and can't be undone.
- **Folders:** **+ New folder** creates a folder and opens its page (`/folders/:id`). There you rename it, move it with the **Inside** menu, add documents or subfolders to it, or delete it. Folders can sit inside folders; the menu never offers a folder's own subfolders, and the database refuses them too. Deleting a folder never deletes documents: its contents move up into the folder that contained it.
- **Moving documents:** the **Folder** menu at the top of a document moves it. The move saves like any other change.
- **Code:** `src/services/documents.js` and `src/services/folders.js` hold every Supabase query. `src/documents/DocumentsProvider.jsx` keeps the folder and document lists (`useDocuments()`), `src/documents/tree.js` arranges them into the sidebar tree, and `src/documents/useAutosave.js` handles saving.

The `documents` and `folders` tables must exist in the Supabase project before this works. If it doesn't, the sidebar shows "Couldn't load your documents".

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm test` | Run the React component tests |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Preview the production build locally |

## Project structure

```text
src/
	App.jsx         Providers and routes
	main.jsx        React application entry point
	style.css       Responsive application styles
	auth/           Session handling and the signed-in route guard
	components/     App layout, sidebar directory and the Markdown editor
	documents/      Document list state and autosave
	pages/          Route pages
	services/       Routes and Supabase queries
	utils/          The shared Supabase client
index.html        Vite HTML entry point
```

## Continuous integration

GitHub Actions runs the test suite and production build on pull requests targeting `main`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the PR workflow and repository merge requirements.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and pull request checklist.
