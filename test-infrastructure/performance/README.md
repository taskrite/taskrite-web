# Browser performance measurements

This harness loads the production build in Chromium with generated data and records how long pages take to load. It never uses a real API or database.

**It is not finished.** It measures page loads only. Interactions such as filtering or drag and drop are listed in the plan but reported as `NOT_MEASURED`. Because of that, a run always ends with an error, even when every page load was measured (`PARTIAL_NAVIGATION_ONLY`). It has not been run successfully on Linux yet, so treat its results as a starting point and not as a benchmark.

## Running it

```bash
npm run build
npm run performance:browser
```

To measure a build in another folder, run `node test-infrastructure/isolation/native-runner.cjs --performance <folder>`.

It needs the same Linux setup as `npm run release:smoke`: Chromium runs in a network namespace without access to the outside. On Windows and macOS the command stops with an error. Before measuring, it checks the build's file hashes and runs the smoke test.

Results are written to `.tmp/frontend-phase3/browser-results.json` while the run goes on. The run stops after seven minutes, so it cannot measure long sessions.

## What it loads

`plan.cjs` lists the scenarios:

- the task board with 100, 500, 1000 and 5000 tasks, each with 5 and 20 columns
- a chat with 50, 500 and 2000 messages
- the dashboard
- a support report with 5000 tickets

`fixtures.cjs` answers the API requests. A request it does not know gets status 501 and fails the sample. Add the missing answer there, in the shape the API really uses. Do not add a general empty answer, because it would hide missing data.

A script in the page sends API requests to the local fixture server and signs in with a made-up token. Server authentication is therefore not tested. Any other outside request fails the sample.

## How it measures

- Each scenario runs in five separate browser contexts. Each context loads the page twice: with an empty cache and with a filled one.
- A sample counts only when the expected content is on the page, for example the right number of task cards.
- Failed samples stay in the results with their errors but are left out of the median and the 95th percentile. Both need at least five good samples.
- The results name the browser, processor, Node version and viewport. CPU and network are not slowed down.

It records largest contentful paint, layout shift, long tasks, DOM nodes, event listeners, JavaScript heap, open object URLs, request count, transferred bytes and the time until the content is ready.

Keep in mind when you read them:

- These are samples from one machine. Do not compare them with values from real users.
- Heap and DOM numbers are single readings, not proof of a memory leak.
- `NOT_MEASURED` means unknown, not zero. Interaction delay (INP), React render times and detached DOM nodes are always `NOT_MEASURED`.

## What is missing

- running it on Linux and completing the answers in `fixtures.cjs`
- drivers that use the real controls and check the result: filters, drag and drop, task details, sprint switch, scrolling, loading older messages, reactions, attachment previews, reconnecting, and switching chat, department, date range and workspace
- five measurements of each of these with an empty and with a filled cache
