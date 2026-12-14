# East Pole

**Live site:** https://east-pole-mst.github.io/east_pole_frontend/

East Pole is the React frontend for a calm, straightforward text editor. Signed-in writers create, edit, rename and delete Markdown documents, organize them in folders, and leave named **bookmarks** at the spots they want to return to. They can star the documents they use most, put pictures in the text, set a photo behind a document, and turn a picture of text into Markdown with **Read from image**. Everything is saved to their account in Supabase as they type.

The database, security rules and Edge Functions live in a separate repository, [east_pole_backend](https://github.com/East-Pole-MST/east_pole_backend).

## Built with

- React 19 and React Router, bundled with Vite
- Tiptap for the Markdown editor, and Material UI
- Supabase for sign-in, the database, image storage and Edge Functions
- Vitest and Testing Library for the tests

## Requirements

- Node.js 20.19 or newer
- npm (included with Node.js)

## Getting started

1. Clone the repository and install dependencies:

   ```sh
   git clone https://github.com/East-Pole-MST/east_pole_frontend.git
   cd east_pole_frontend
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
- **Confirmation links:** the link returns to the address the app is running on, including its base path. That address must be listed in Supabase Dashboard → Authentication → URL Configuration → **Redirect URLs**: `http://localhost:5173/` for local development and `https://east-pole-mst.github.io/east_pole_frontend/` for the published site. Otherwise Supabase sends people to the project's Site URL instead.
- **Code:** `src/auth/AuthProvider.jsx` holds the session and exposes `useAuth()` (`user`, `session`, `loading`, `signIn`, `signUp`, `signOut`). `src/auth/RequireAuth.jsx` guards the routes in `src/services/routes.jsx`.

Tests replace the Supabase client, including the `documents` and `folders` tables and Storage, with a fake (see `src/App.test.jsx`), so `npm test` needs no `.env` and never contacts Supabase.

## Documents

Documents are rows in the `documents` table in Supabase: a title and Markdown content, owned by the user who created them. Folders are rows in the `folders` table. The tables and their Row-Level Security rules are defined in `east_pole_backend`'s migrations, so the frontend only ever sees the signed-in user's own documents. A new account also gets a "Welcome to East Pole" document from the backend.

- **Opening:** the sidebar shows the user's folders and documents as a tree. In each folder, subfolders come first, then documents, each in the order they were created. Opening a document loads its content.
- **Saving:** changes to the title or text save automatically 0.8 seconds after typing stops. The page shows **Unsaved changes**, **Saving…** or **Saved**. If a save fails, the changes are kept and **Try again** sends them. Leaving a document saves whatever is still waiting, and closing the tab with unsaved changes asks first.
- **Creating and deleting:** **+ New document** in the sidebar creates an "Untitled" document and opens it. **Delete** on a document asks for confirmation and can't be undone.
- **Folders:** **+ New folder** creates a folder and opens its page (`/folders/:id`). There you rename it, move it with the **Inside** menu, add documents or subfolders to it, or delete it. Folders can sit inside folders; the menu never offers a folder's own subfolders, and the database refuses them too. Deleting a folder never deletes documents: its contents move up into the folder that contained it.
- **Moving documents:** the **Folder** menu at the top of a document moves it. The move saves like any other change.
- **Starred:** the star on the right of a document in the sidebar, or **Star** at the top right of an open document, stars it. Starred documents appear as shortcuts in the **Starred** group at the top of the sidebar, in the order they were starred, and also stay in their own folder. The star saves at once to `documents.starred_at` (a timestamp, or `null`). If saving fails, the star goes back and the page says so.
- **Images in the text:** **Insert image** at the top of a document uploads one or more images (PNG, JPEG, WebP or GIF, up to 5 MB each) and puts them where the cursor is, or at the end if you haven't clicked into the text yet. Pasting or dropping an image into the text does the same. The Markdown keeps a lasting reference, `![name](upload:<path>)`, and the editor shows it through a signed URL each time the document opens. If the file can no longer be opened, its name is shown in a dashed box instead.
- **Backgrounds:** **Background** at the top of a document puts a photo behind it: one of six example photos, or one of the user's own images. **Upload an image** accepts PNG, JPEG, WebP or GIF up to 5 MB, and uses the image right away. The document then sits on a sheet of paper over the photo so the text stays readable. The choice saves like any other change, to `documents.background_image` (`stock:<id>`, `upload:<path>` or `null`). Deleting one of your images also takes it off every document that used it.
- **Images:** uploads go to the private `attachments` bucket in Supabase Storage, under `<user id>/backgrounds/` for backgrounds and `<user id>/images/` for images in the text. Storage policies let each user upload, list, open and delete only their own files, and the bucket itself refuses other file types and anything over 5 MB. The app shows uploads through signed URLs that expire after an hour. The example photos ship with the app in `src/assets/backgrounds/` (from Unsplash; see `CREDITS.md` there).
- **Code:** `src/services/documents.js`, `src/services/folders.js` and `src/services/images.js` hold every Supabase query. `src/documents/DocumentsProvider.jsx` keeps the folder and document lists (`useDocuments()`), `src/documents/tree.js` arranges them into the sidebar tree, `src/documents/backgrounds.js` lists the example photos and reads background values, and `src/documents/useAutosave.js` handles saving.

The `documents` and `folders` tables must exist in the Supabase project before this works. If they don't, the sidebar shows "Couldn't load your documents".

Text in a picture can be brought into a document with **Read from image**: see [Read text from an image](#read-text-from-an-image-ocr).

## Bookmarks

A bookmark is a named spot in a document, so a writer can come back to it without scrolling. (To keep a whole document close at hand, star it instead: see **Starred** above.)

- **Making one:** click in the text where you want to return to, then choose **Bookmark** at the top of the page and give it a name of up to 20 characters. It appears in the **Bookmarks** column on the left, marked with a bookmark icon, and a blue dot appears in the page margin beside that line.
- **The dots:** each dot sits at the right-hand edge of the page, level with its line, and is re-measured after every edit so it moves with the text as it reflows. Clicking a dot jumps to that bookmark, just like clicking its name in the column.
- **Jumping:** click a name in the column. The page scrolls to the bookmark and the cursor moves there, so typing can carry on from that point.
- **Removing:** the **×** beside a name deletes that bookmark. The text itself is never changed.
- **Staying put:** a bookmark remembers a character offset plus the text that followed it, so it is found again after the text above it is edited. If the anchored text is deleted, the bookmark stays in the column but clicking it does nothing.
- **Storage:** bookmarks are rows in the `bookmarks` table, defined in `east_pole_backend`'s migrations with Row-Level Security, so a writer only ever sees their own. Until that migration is deployed, the column reads "Bookmarks are unavailable." and adding one says "Bookmarks aren't set up on the server yet."
- **Layout:** the document header and the bookmark column stay in place; only the document body scrolls, so the dots scroll with the lines they mark. On small screens the page is one column instead: the header, the bookmarks as a row of cards, then the text, all scrolling together.
- **Code:** `src/services/bookmarks.js` holds the queries, `src/documents/useBookmarks.js` keeps the list for the page, `src/components/bookmarkAnchors.js` turns the cursor into the stored coordinates, `src/components/markdownCanvas.jsx` measures each anchor and draws its dot in the margin, and `src/components/BookmarkRail.jsx` and `src/components/BookmarkNameDialog.jsx` are the column and the naming dialog.

## Read text from an image (OCR)

On a document page, **Read from image** turns one PNG or JPEG into Markdown you can edit. It adds the recognized text only, never the picture; use **Insert image** to put the picture itself in the document.

1. Choose one PNG or JPEG (up to 1 MB). A preview is shown.
2. **Read text** sends it to the `ocr` Supabase Edge Function (`src/services/ocr.js`) with the signed-in user's session. The OCR provider key stays on the server.
3. Review and edit the recognized Markdown. Lines the engine was unsure about are listed.
4. **Insert** (empty document), **Add to end**, or **Replace document**. Cancel, or any error, leaves the document unchanged. Normal autosave and undo apply after inserting.

The image is read by a third-party OCR service (OCR.space), so avoid private or sensitive pictures. Requires the backend `ocr` function to be deployed with the `OCR_SPACE_API_KEY` secret set. Tests use mocked OCR responses: `npm test`.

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
	App.test.jsx    Tests for the whole app
	main.jsx        React application entry point
	style.css       Responsive application styles
	assets/         Example background photos and their credits
	auth/           Session handling and the signed-in route guard
	components/     App layout, sidebar directory, Markdown editor, bookmarks and dialogs
	documents/      Document and folder state, autosave, bookmarks and backgrounds
	pages/          Route pages
	services/       Routes and Supabase queries
	utils/          The shared Supabase client
index.html        Vite HTML entry point
```

## Deployment

The app is published to GitHub Pages at **https://east-pole-mst.github.io/east_pole_frontend/** by `.github/workflows/deploy-pages.yml`. It runs on every push to `main` (and from **Actions → Deploy to GitHub Pages → Run workflow**): it runs the tests, builds the app under the `/east_pole_frontend/` base path, and publishes `dist/`.

- **Base path:** Pages serves the site under `/east_pole_frontend/`, so the workflow sets `VITE_BASE_PATH`, which `vite.config.js` uses as Vite's `base`. The router (`src/main.jsx`) and the sign-up confirmation link (`src/auth/AuthProvider.jsx`) follow it. Local development and plain `npm run build` still use `/`.
- **Direct links:** Pages has no fallback for single-page apps, so the workflow copies `index.html` to `404.html`. A link such as `/east_pole_frontend/documents/<id>` then loads the app, which opens the right page. (The server still answers those links with status 404; browsers show the page normally.)

One-time setup, by a repository admin:

1. **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**. GitHub Pages for a private repository needs a paid GitHub plan (or GitHub Team through GitHub Education); on the free plan the repository must be public.
2. **Settings → Secrets and variables → Actions → Variables:** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, with the same values as your `.env`. They are built into the public site, which is expected for the publishable key. Never add the secret / service role key.
3. **Supabase Dashboard → Authentication → URL Configuration:** add `https://east-pole-mst.github.io/east_pole_frontend/` to **Redirect URLs**, so sign-up confirmation links return to the published site.

If the variables are missing, the workflow stops with an error instead of publishing a broken site.

## Continuous integration

GitHub Actions runs the test suite and production build on pull requests targeting `main` and on every push to `main`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the PR workflow and repository merge requirements.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and pull request checklist.
