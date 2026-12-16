# Contributing to East Pole

Thanks for contributing. 

1. Install Node.js 20.19 or up.
2. Install dependencies using the command `npm install`.
3. Start w/ `npm run dev`.
4. Run `npm test` and `npm run build`.

## Making updates

- Update `main` and create a explanatory branch name. 

	```sh
	git switch main
	git pull --ff-only origin main
	git switch -c feature/short-description
	```

- Keep each change focused. 
- Update the README when you need to. 

## PRs

Push your branch and open a PR on Github. 

```sh
git add <changed-files>
git commit -m "Describe the change"
git push -u origin feature/short-description
```

On GitHub, select **New pull request**, set the base to `main` and make your PR. Give a brief description. 

### Merge conditions

- Tests have to pass/no merge conflicts 
- A reviewer approves
