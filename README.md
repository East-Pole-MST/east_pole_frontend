# East Pole

East Pole is the React frontend for a calm, straightforward text editor. The starter workspace supports editing a document, saving the current draft in the browser, checking its word count, and downloading it as a plain-text file.

## Requirements

- Node.js 20.19 or newer
- npm (included with Node.js)

## Getting started

```sh
npm install
npm run dev
```

Vite prints the local URL when the development server starts.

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
## Full-Stack Supabase Integration

The `/integration-test` route demonstrates authenticated document CRUD operations using Supabase Edge Functions and PostgreSQL.

### Setup

1. Start local Supabase from the backend repository using `npx supabase start`.
2. Run `npx supabase functions serve documents --no-verify-jwt`.
3. Create `.env.local` using `.env.example` as a template.
4. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
5. Run `npm install` and `npm run dev`.
6. Navigate to `/integration-test`.

### Implementation

The integration includes email/password authentication, session handling, a reusable API service, shared data validation, document CRUD operations, loading states, and error handling.

The user's access token is forwarded to the backend Edge Function. PostgreSQL Row-Level Security restricts document access to the authenticated owner.

### Testing

Create two confirmed development users and configure the following environment variables:

- TEST_USER_EMAIL
- TEST_USER_PASSWORD
- TEST_USER_B_EMAIL
- TEST_USER_B_PASSWORD

Run `npm test` for component tests and `npm run test:e2e` for the automated full-stack integration test.

The integration test verifies CRUD operations, persistence, invalid input rejection, unauthorized access, and RLS.

Only publishable or anonymous Supabase keys may be used in the frontend. Never commit server-side credentials.