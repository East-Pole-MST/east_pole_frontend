# East Pole

**Live site:** https://east-pole-mst.github.io/east_pole_frontend/

East Pole is the a simple, and easy to use text editor that's meant to help writers, researchers, and other people who deal with complex documents. 

## We used:

- React 19 and React Router/Vite
- Tiptap for the Markdown text editor
- Supabase for the database
- Vitest and Testing Library for the tests

## Requirements

- Node.js 20.19 or up

## To Start

1. Unzip the repo, then install dependencies:

   ```sh
   cd east_pole_frontend
   npm install
   ```

2. Create your `.env` file in the main frontend repo:

   ```sh
   cp .env.example .env
   ```

These details are not private or sensitive, so for convenience, this fully sets up your .env. This doesn't let you run the backend, though, so functionality is limited; if you want to do that, just use the live server link (see our documentation for that), as passing sensitive keys over email or canvas isn't very secure. 

4. Start it:

   ```sh
   npm run dev
   ```

   Restart it after changing `.env` to make sure its actually read. 

## Accounts and sign-in

The app uses Supabase Auth with email and password. 

- **Creating an account:** click **Create an account** when you're on the sign-in page and authenticate via the email it will send you (sometimes the email takes a while). 

## Documents

Documents have a title and Markdown text. Folders are rows in the `folders` table. See the "Welcome to East Pole" document for a new user. 

- **Opening a doc:** the sidebar shows documents and folders, which can be extended to show inside contents. Click docs to enter them. 
- **Saving:** We use auto-save. 
- **Creating and deleting:** Use **New document** in the sidebar to make one, or **Delete** in a document to delete it. Also go to the "folder" area in a document to choose where it is. 
- **Folders:** Use **New folder** to create a folder and name it. You can also move where it is using the "inside" menu, or add documents or folders inside of it, or delete it. 
- **Moving documents:** the **Folder** menu at the top of a document moves it. The move saves like any other change.
- **Starred:** In the sidebar, each doc has a star on its righthand side; click it to the start the document or click "star" in the top while in a doc. Starred docs will go to a special folders at the top of the sidebar and be easy to reach. 
- **Images/text:** Use **Insert image** to insert an image at the cursor's place. 
- **Backgrounds:** Click **Background** at the top of a doc to put a photo behind it, either by choosing a premade background or inserting an image for it.
- **Text from image (uses OCR API key):** On a document page, use **Read from image** to turn a PNG/JPEG (up to 1 MB) into editable text.
- **Bookmarks**: Click "**Bookmark** to make and name a bookmark, which will appear in the column on the left. Click a bookmark to jump to it, and click the "x" to delete it.

The `documents` and `folders` tables have to exist in the Supabase project before running, otherwise it'll say "Couldn't load your documents".

## Commands you can use

Command: `npm run dev` (to start it)
Command: `npm test` (to run tests)
Command: `npm run build` (to create a build)
Command: `npm run preview` (to preview locally)

## CI

Auto-tests happen when pull requests on main are made/merged. 
