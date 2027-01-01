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

## Switching to opentrainer.me

Before redirecting the old origin, finish any open ride and export **Past rides → Export ride backup**. Export favorite workouts separately. Reimport rides under **Past rides → Manage local ride data → Merge ride backup** on the new origin. Browser permissions, rider settings and recovery checkpoints stay on the original origin.

1. [Verify ownership](https://github.com/settings/pages) with GitHub’s TXT challenge. Keep the TXT record in DNS.
2. Save the apex domain in [repository Pages settings](https://github.com/cemergin/open-trainer-ftms/settings/pages). Follow [GitHub’s DNS instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) for four apex A records and a www CNAME to cemergin.github.io. This Actions deployment needs no CNAME file.
3. Check the apex, www, the old project redirect and HTTPS before turning on Enforce HTTPS. Set the Actions repository variable `OPENTRAINER_DOMAIN` to `opentrainer.me` and dispatch CI on main. The build switches canonical links, share previews, invitations and the browser test path together. An unset variable keeps the project URL. Local testing uses `export OPENTRAINER_DOMAIN=opentrainer.me` before building and running browser tests.
4. Check the live revision and social card. Test the ride app, guide and Lab in a fresh browser profile. Reauthorize Bluetooth. For rollback, restore parking DNS before releasing the domain, clear the variable and redeploy.
