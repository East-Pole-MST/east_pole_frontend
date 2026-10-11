# Contributing to East Pole

Thanks for contributing. Keep changes focused, accessible, responsive, and consistent with the existing React and CSS patterns.

## Local development

1. Install Node.js 20.19 or newer.
2. Install dependencies with `npm install`.
3. Start the development server with `npm run dev`.
4. Run `npm test` for the automated tests and `npm run build` for the production build.
5. Check affected workflows in the browser at desktop and mobile widths.

## Making a change

- Update `main` and create a short, descriptive branch, such as `feature/document-export` or `fix/mobile-toolbar`:

	```sh
	git switch main
	git pull --ff-only origin main
	git switch -c feature/short-description
	```

- Keep each change focused and avoid committing generated output, dependency folders, or local environment files.
- Use semantic HTML, provide accessible labels for controls, and preserve visible keyboard focus.
- Check that the interface remains usable at narrow viewport widths and respects reduced-motion preferences.
- Update the README when setup steps, commands, or user-visible behavior change.
- Before pushing, run `npm test` and `npm run build` locally.

## Pull requests

Push your branch and open a pull request on GitHub:

```sh
git add <changed-files>
git commit -m "Describe the change"
git push -u origin feature/short-description
```

On GitHub, select **New pull request**, set the base to `main` and compare your branch, then create the pull request. Fill in the summary, motivation, test results, and any relevant issue. Include screenshots for visual changes. The repository's [pull request template](.github/pull_request_template.md) provides a checklist.

### Merge conditions

- The `test-and-build` check must pass. It runs `npm test` and `npm run build` for pull requests targeting `main`.
- Required reviewer approvals must be present, and all review conversations must be resolved.
- The branch must have no merge conflicts with `main`.
- The pull request description and checklist must be complete.

Repository administrators must enable these conditions in GitHub under **Settings → Rules → Rulesets** (or **Settings → Branches**): target `main`, require a pull request before merging, require the `test-and-build` status check, and set the desired approval count. Without those repository rules, GitHub Actions reports failures but does not block merging automatically.