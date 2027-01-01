# GitHub Pages

The public site includes the [ride app](https://cemergin.github.io/open-trainer-ftms/), [Trainer Lab](https://cemergin.github.io/open-trainer-ftms/lab.html) and [visual review](https://cemergin.github.io/open-trainer-ftms/visual-review.html).

## Release flow

1. [CI](./.github/workflows/ci.yml) builds the site on Node 22 and 24. The required Node 22 job runs Chromium against the production files under the project subpath.
2. On pushes to `main` and manual CI runs on `main` in this repository, that job uploads the tested directory as the Pages artifact. Pull requests can run browser tests without deployment credentials.
3. The Pages job waits for both builds, the Node 20 consumer check, package verification, coverage, lint, release tests and audit. Only this job has Pages and identity token write permissions. It checks the current tip of `main` before publishing and verifies [revision.txt](https://cemergin.github.io/open-trainer-ftms/revision.txt) afterwards.
4. Check [Actions](https://github.com/cemergin/open-trainer-ftms/actions/workflows/ci.yml) for failures. A failed verification leaves the previous site in place. A revision mismatch after publication requires checking the live site and deployment logs.

## Reproduce and recover

Run `npm ci --ignore-scripts`, `npx playwright install --only-shell chromium`, `npm run verify` and `npm run test:e2e` from the root. See [Contributing](./CONTRIBUTING.md) for traces.

For a transient failure, run the full CI workflow on the latest `main` with `gh workflow run ci.yml --ref main`. For a regression, revert the offending change through a pull request and let CI publish the new commit. An old workflow run cannot republish a superseded commit.

The Pages source is **GitHub Actions**. The `github-pages` environment allows deployments from `main`. The previous `gh-pages` branch is retained for historical reference. A fork needs its own environment, source setting, repository guards and preview path. See [GitHub’s custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

Publishing the FTMS package to npm remains a separate manual workflow.
