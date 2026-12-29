# TaskRite Web

[![Frontend Quality](https://github.com/taskrite/taskrite-web/actions/workflows/frontend-quality.yml/badge.svg)](https://github.com/taskrite/taskrite-web/actions/workflows/frontend-quality.yml) [![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue)](LICENSE)

TaskRite Web is the browser client of TaskRite, a workspace for teams that plan work, support customers and talk to each other in one place. It is a single-page app built with React and TypeScript, with an interface in English and Turkish. The website of TaskRite is <https://taskrite.com.tr>.

> **You need a backend.** This repository contains the web client only. Sign-in and every screen behind it need a running [**TaskRite API**](https://github.com/taskrite/taskrite-api), which is a separate open source project. Its README explains how to install it. See [Connecting an API](#connecting-an-api).

**To try TaskRite,** use the [Docker quick start](https://github.com/taskrite/taskrite-api#quick-start-with-docker) in the README of TaskRite API. One command there starts the API, its database and this client.

![Task board with a running sprint](docs/screenshots/board.png)

| Calendar                                                | Customer support                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ![Calendar in week view](docs/screenshots/calendar.png) | ![Customer support desk with an open request](docs/screenshots/customer-support.png) |

## Features

- **Tasks:** board, backlog and sprint planning, task details with comments, history and attachments
- **Planning:** calendar, personal to-dos, time tracking (Clockwork) and delivery control
- **Customer support:** support tickets, a customer portal and ticket reporting
- **Communication:** group chat, voice and video calls, and notifications
- **GitLab:** repositories, merge requests and pipelines next to your tasks
- **Insight:** dashboards for personal work, teams and support
- **Administration:** products, departments, roles, permissions, and billing screens
- **Interface:** light and dark themes, English and Turkish

Times are shown in the time zone of the user's device. What a user sees also depends on their permissions and on what the API enables.

## Getting started

You need Node.js 22.12 or later in the 22.x line, or Node.js 24 or later.

```bash
git clone https://github.com/taskrite/taskrite-web.git
cd taskrite-web
npm ci
cp .env.example .env.local
npm start
```

Set `VITE_API_BASE_URL` in `.env.local` to the address of your API, for example `https://localhost:7248`. The app then runs at <http://localhost:3000>, the address the API uses for links in e-mails.

The development server forwards `/api`, `/generalHub` and `/uploads` to that address, so session cookies stay on one origin. Set the environment variable `DEV_API_PROXY=0` to call the API directly instead.

## Configuration

| Variable                     | Purpose                                                                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`          | Base URL of the API. Production builds require HTTPS and reject localhost, or take `same-origin`.                                      |
| `VITE_DEPLOYMENT_MODE`       | `SaaS` turns on self-service registration and workspace accounts. `Enterprise` hides registration and turns on system user management. |
| `VITE_ENABLE_CLIENT_CONSOLE` | `true` keeps browser console output in production builds.                                                                              |

These values are public: they end up in the JavaScript sent to the browser. Never put a secret in them. Only the settings listed in [`release/client-env.cjs`](release/client-env.cjs) reach the app.

## Connecting an API

The client talks to the API over HTTPS and uses SignalR at `/generalHub` for live updates. [`src/config/apiConfig.ts`](src/config/apiConfig.ts) is the starting point for the endpoints it calls.

This client contains no terms of service, privacy policy or other legal text, and it does not ask for consent at registration or when an invitation is accepted. An API that requires a consent field in those requests will reject them. If you run TaskRite for other people, add the legal pages and consent steps that apply to you.

## Building for production

Production builds read `.env.production` and environment variables, not `.env.local`. The address in `.env.production` is a placeholder, so set your own before you build:

```bash
VITE_API_BASE_URL=https://api.your-domain.com VITE_DEPLOYMENT_MODE=Enterprise npm run build
```

In PowerShell:

```powershell
$env:VITE_API_BASE_URL = "https://api.your-domain.com"
$env:VITE_DEPLOYMENT_MODE = "Enterprise"
npm run build
```

The result is a static site in `build/`. Serve it from any web server that returns `index.html` for unknown paths. A configuration for IIS is included in [`public/web.config`](public/web.config).

To serve the app from a container, build the nginx image from the project root:

```bash
docker build -f release/Dockerfile.production --build-arg VITE_API_BASE_URL=https://api.your-domain.com --build-arg VITE_DEPLOYMENT_MODE=Enterprise -t taskrite-web-standalone .
docker run --rm -p 8080:80 taskrite-web-standalone
```

The API address is fixed when the image is built. The container serves plain HTTP on port 80, so put it behind a proxy that handles HTTPS. Its rules are in [`nginx.conf`](nginx.conf).

If one web server serves both this client and the API, build with `VITE_API_BASE_URL=same-origin`. The client then uses the address it was opened with, so the same build works on every domain. Your web server has to pass `/api`, `/uploads` and `/generalHub` on to the API. In the nginx image you can add that as a file in `/etc/nginx/taskrite/`, as the Docker setup of TaskRite API does.

Also replace the `app.example.com` addresses in [`index.html`](index.html). They are used for link previews. More detail is in [`release/README.md`](release/README.md).

## Development

| Command                                 | What it does                                           |
| --------------------------------------- | ------------------------------------------------------ |
| `npm start`                             | Starts the development server                          |
| `npm run typecheck`                     | Checks types                                           |
| `npm run lint`                          | Runs ESLint on `src`                                   |
| `npm test`                              | Runs all unit and component tests                      |
| `npm test -- --testPathPattern=src/lib` | Runs the tests whose path matches                      |
| `npm run build`                         | Creates a production build                             |
| `npm run preview`                       | Serves the production build at <http://127.0.0.1:4173> |
| `npm run storybook`                     | Opens the component workshop on port 6006              |

[`CONTRIBUTING.md`](CONTRIBUTING.md#tests) explains how to run single tests, watch mode and the end-to-end tests.

### Project structure

```text
src/
  app/            App entry, routes, sidebar, top bar and access guards
  assets/         Images
  components/     Shared UI: basic controls, page shell, feedback and icons
  config/         API address and deployment mode
  context/        App-wide state such as session, language and theme
  design-system/  Design tokens
  features/       One folder per product area
  hooks/          Shared hooks
  i18n/           English and Turkish texts
  lib/            Shared code without UI: API client, live updates, security, formatting
  styles/         Global styles
  test/           Test setup and repository-wide checks
  types/          Type declarations for packages
release/              Production build and checks
test-infrastructure/  Test runner and infrastructure tests
e2e/                  End-to-end tests
visual/               Visual tests for Storybook
scripts/              Lint and bundle size checks
```

Every feature uses the same folders and has only the ones it needs:

```text
src/features/<feature>/
  pages/       Screens opened by a route
  components/  UI parts, grouped by topic in larger features
  hooks/       React hooks
  api/         Requests, query keys and response handling
  utils/       Logic without UI
  context/     State shared inside the feature
  types.ts     Types
```

Where new code goes:

- Code for one product area goes in that feature. Move it to `components`, `hooks` or `lib` once several features need it.
- Tests go in a `__tests__` folder next to the code they cover.
- Styles and stories stay next to their component.
- Use relative imports for nearby files and `@/` for the rest. `@/` points to `src`, as in `@/lib/api/apiClient`.

## Contributing

Bug reports and pull requests are welcome. [`CONTRIBUTING.md`](CONTRIBUTING.md) explains the checks, the tests and what a pull request needs. Report security problems privately, as described in [`SECURITY.md`](SECURITY.md).

## License

Copyright (C) 2026 TaskRite

TaskRite Web is free software, licensed under the GNU Affero General Public License, version 3 only (`AGPL-3.0-only`). It comes with no warranty. The full text is in [`LICENSE`](LICENSE).

In short, you may use, change and share it, including commercially. If you distribute it, or let people use a modified version over a network, you must offer those people the source code of your version under the same license. The license text is what counts, not this summary.

The icons in `src/components/icons/material` come from Google's Material Icons and are licensed under Apache-2.0, see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). npm packages keep their own licenses.
