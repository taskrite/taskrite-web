# Contributing to TaskRite Web

Bug reports and pull requests are welcome. Report security problems privately, as described in [`SECURITY.md`](SECURITY.md).

## Setup

Follow [Getting started](README.md#getting-started) in the README. You need a running TaskRite API to sign in, but not for the checks and tests below.

[Project structure](README.md#project-structure) explains where new code goes.

## Checks

| Command                | What it does                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `npm run typecheck`    | Checks types                                                                                  |
| `npm run lint`         | Runs ESLint on `src`                                                                          |
| `npm run lint:changed` | Runs ESLint on the lines you changed and Prettier on the files you added, as pull requests do |
| `npm test`             | Runs all unit and component tests                                                             |
| `npm run build`        | Creates a production build. Set `VITE_API_BASE_URL` to any HTTPS address, see the README      |

## Tests

Run tests through `npm test`, not by calling Jest directly. The test runner blocks access to outside networks, and tests refuse to start without it.

Everything after `--` selects or controls tests:

```bash
npm test -- src/lib                         # test files whose path matches
npm test -- --testPathPattern="todos|chat"  # the same, as a regular expression
npm test -- -t "keeps the draft"            # tests whose name matches
npm test -- --watch src/features/todos      # run again after every change
npm test -- -u                              # update snapshots
```

- `--testNamePattern` is the long form of `-t`.
- `--watch` runs every matching test again, not only those of changed files. Finding changed files needs git, and tests may not start other programs. A watch session is reported as `WATCH_ENDED`, never as a pass.
- Other Jest options are refused, because options such as `--config` could switch off the network protection.

The runner shows the test output and also saves it to `.tmp/test-runs/<run id>/output.log`. When a run fails, it prints the path of that file. When a run fails in GitHub Actions, the logs are attached to the workflow run as `test-output-<system>`.

Changes to `test-infrastructure/` or `release/` have their own tests: `npm run infrastructure:test`, `npm run test:isolation` and `npm run release:test`.

The end-to-end tests need a Linux sandbox and test accounts. See [`e2e/README.md`](e2e/README.md).

## Pull requests

Before you open a pull request:

1. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`.
2. Add tests for behaviour you change.
3. Put visible text in both `src/i18n/locales/en.ts` and `src/i18n/locales/tr.ts`. A test checks that the two files have the same keys.
4. Load server data with TanStack Query, as described in [`src/lib/query/README.md`](src/lib/query/README.md).
5. Keep secrets, customer data and private addresses out of the repository.

Keep a pull request to one topic, and explain what changes for the user and why.

By contributing you agree that your work is published under the license of this project, `AGPL-3.0-only`. If you add code or artwork from someone else, name its source and license in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
