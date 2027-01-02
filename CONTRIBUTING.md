# Contributing to Open Trainer

Thank you for helping make open indoor training software safer and more useful.

## Development setup

Requirements:

- Node.js 22.13+ (22.x), 24.x, or 26+ for workspace development
- npm 10.9 or newer
- Chrome or Edge only when testing physical Web Bluetooth hardware

Use `nvm use` for the recommended Node.js 24 toolchain. TypeScript 7 compiles the workspace through the explicit `typescript-build` alias. The `typescript` alias supplies Microsoft’s TypeScript 6 compatibility API for typed ESLint; it does not replace the build compiler. The published FTMS library
still supports Node.js 20.19+; CI checks its installed runtime separately from the
development tools.

```sh
npm ci
npm run verify
```

Use `npm run dev` and the simulator for normal Trainer Lab development. Physical-trainer tests must begin at low resistance on an unoccupied bike, with another trainer application fully disconnected.

## Test the desktop app

Run `npm run test:lab:coverage` after building the library. The suite mounts the real ride and Lab HTML in jsdom with simulated FTMS devices. It reports on all app source files, including unimported ones. The [Vitest configuration](./apps/trainer-lab/vitest.config.ts) also checks individual ride, storage and entry point files so graphics coverage cannot mask a control regression.

Run these commands from the root for the separate Chromium gate. On a clean Linux runner add `--with-deps` to the install command.

```sh
npx playwright install --only-shell chromium
npm run build
npm run test:e2e
```

The browser suite serves the built app on port 4197 at the Pages subpath by default or at the root with `OPENTRAINER_DOMAIN=opentrainer.me`. Each test uses an isolated browser context and simulator data. Chromium runs muted. When testing spoken cues, call `await captureCoaching(page)` from `e2e/coaching.mjs` before navigation. Assert on `globalThis.spoken` so the computer’s voice stays silent. Rebuild after editing the app. On failure, inspect the screenshot and open a trace with `npx playwright show-trace path/to/trace.zip`. CI retains browser failure artifacts and coverage reports for seven days. Physical trainer evidence still requires the [hardware validation procedure](./HARDWARE_VALIDATION.md).

## Where to make changes

| Area                                 | Start here                                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| Workout timing, control and recovery | `apps/trainer-lab/src/ride.ts`, `ride-control.ts`, `services/storage.ts`                 |
| Bluetooth and simulator              | `packages/ftms/src` and the package tests                                                |
| Dashboard, rider and city art        | `apps/trainer-lab/src/ui` and [visual review](https://opentrainer.me/visual-review.html) |
| Illustrated manual                   | `apps/trainer-lab/guide.html`, `src/guide.css` and `public/guide` within the app         |
| Browser tests and deployment         | `e2e/trainer.spec.mjs`, `playwright.config.mjs`, [Pages deployment](./GITHUB_PAGES.md)   |

The city regression test compares the Cheering section for each city with a 16 × 9 reference in `e2e/scene-colors.json`. When artwork intentionally changes, review the full scene first. Use the same high-quality canvas downsampling as the test, then replace only the affected city’s value with the base64 PNG data from `sample` after its comma. Rerun all 20 comparisons. The small images detect broad changes to color and layout, while fine details still need visual review.

For documentation screenshots, use a fresh browser profile and the simulator. Set a 1440 × 960 viewport, choose Tokyo, City surges, 20 minutes and Spicy mix 1. Use the demo heart rate sensor. For live screenshots only, skip the simulator warm-up to reach the first straight, then capture Dashboard on the first bend. Check images for personal information. Open `guide.html` locally and check the print preview before sharing. When the guide changes, print the published URL to an A4 PDF with default margins and browser headers off. Replace `public/guide/rider-guide.pdf` in the app. Check every page and make sure links resolve to the public site. The [sharing panel](https://opentrainer.me/guide.html#share) uses a 1200 × 630 gameplay card and an illustrated poster. Forks deploying elsewhere should update absolute preview URLs and the invitation in `index.html` and `guide.html`.

## Pull requests

Keep protocol parsing, trainer semantics, transports, and UI concerns in their existing boundaries. Add or update tests before changing observable library behavior. Avoid model-name conditionals when a capability check or compatibility profile can express the behavior.

For a user-visible `@open-trainer/ftms` change, run `npm run changeset` and commit the generated file. Documentation, tests, CI, and unpublished Trainer Lab work do not require a changeset.

Pull requests should explain:

- The behavior and motivation.
- How it was verified.
- Hardware model and firmware for device-specific observations.
- Safety implications for resistance or control behavior.
- Whether physical evidence is required or changed.

Remove device identifiers and personal workout data from Bluetooth captures before attaching them.

## Commit and release policy

Commits should be small enough to review and use an imperative summary. Changesets calculate package versions and maintain the changelog through a release pull request. Publishing remains a separate, manual GitHub Action with an npm environment gate.

Changes to physical compatibility evidence must follow the [device integration guide](./DEVICE_INTEGRATION_GUIDE.md) and [hardware validation policy](./HARDWARE_VALIDATION.md). The `latest` release channel rejects missing, stale, simulated, or incomplete evidence.

Security vulnerabilities belong in GitHub private vulnerability reporting, not a public issue. See [SECURITY.md](./SECURITY.md).
