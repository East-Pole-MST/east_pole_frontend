# East Pole

East Pole is the React frontend for a calm, straightforward text editor. The starter workspace supports editing a document, saving the current draft in the browser, checking its word count, and downloading it as a plain-text file.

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

Tests replace the Supabase client with a fake (see `src/App.test.jsx`), so `npm test` needs no `.env` and never contacts Supabase.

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
	App.jsx       Editor interface and browser draft persistence
	main.jsx      React application entry point
	style.css     Responsive application styles
index.html      Vite HTML entry point
```

The current draft is stored in this browser's local storage. It is not synced to a server or shared between browsers. Download a plain-text copy to keep a separate file.

## Continuous integration

GitHub Actions runs the test suite and production build on pull requests targeting `main`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the PR workflow and repository merge requirements.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and pull request checklist.
