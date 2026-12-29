# Production builds

`npm run build` creates the site in `build/` with Vite. The [main README](../README.md#building-for-production) explains how to configure and serve it. This page covers the details.

## Settings

A build reads `.env.production` and environment variables. Environment variables win. Other `.env` files are ignored, so a local file cannot end up in a release. The build stops when the API address or the deployment mode is not valid. The address is an HTTPS URL, or `same-origin` when the web server also passes requests on to the API.

Only the three settings in [`client-env.cjs`](client-env.cjs) reach the browser. The older names `REACT_APP_API_BASE_URL`, `REACT_APP_DEPLOYMENT_MODE` and `REACT_APP_ENABLE_CLIENT_CONSOLE` still work. If an old and a new name are both set, their values must be the same.

## Output

- `taskrite-release.json` lists the SHA-256 hash of every file.
- `vite-manifest.json` lists the JavaScript and CSS chunks and what they load.
- JavaScript and CSS are in `static/js` and `static/css`, with a hash in the file name. `public/web.config` and `nginx.conf` let browsers cache only these files for a long time, so keep the paths and those rules in step.
- Source maps are not created.

## Commands

| Command                  | What it does                                                       |
| ------------------------ | ------------------------------------------------------------------ |
| `npm run release:check`  | Checks the settings without building                               |
| `npm run build:checked`  | Checks types, then builds                                          |
| `npm run build:budget`   | Fails when the files needed at startup have grown past their limit |
| `npm run release:verify` | Compares the build with its hashes and chunk list                  |
| `npm run release:test`   | Tests the build configuration                                      |
| `npm run release:smoke`  | Opens the build in Chromium with made-up API answers               |

`release:smoke` needs Linux and an installed Chromium (`npx playwright install chromium`), because the browser runs in a network namespace without access to the outside. On other systems it stops with an error, and there is no setting to skip that check. GitHub Actions runs it on Linux for the builds made on Windows and on Linux.
