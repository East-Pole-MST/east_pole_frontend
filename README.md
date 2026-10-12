# East Pole

East Pole is the React frontend for a calm, straightforward text editor that utilizes Tiptap. The starter workspace supports editing a document, saving the current draft in the browser, checking its word count, and downloading it as a plain-text file.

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
	Editor.jsx    Tiptap editor component
	main.jsx      React application entry point
	style.css     Responsive application styles
index.html      Vite HTML entry point
```

The current draft is stored in this browser's local storage. It is not synced to a server or shared between browsers. Download a plain-text copy to keep a separate file.

## Continuous integration

GitHub Actions runs the test suite and production build on pull requests targeting `main`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the PR workflow and repository merge requirements.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and pull request checklist.
