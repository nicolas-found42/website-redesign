# Running tests locally

This repository has three kinds of local test run. The fast commands are deliberately scoped subsets; **they are not substitutes for full verification**.

## Short edit-feedback loops (partial)

```sh
# Run a focused Chromium spec against Vite's dev server. Production-artifact cases
# tagged [production] are excluded; pass a file, line, or --grep filter.
npm run test:quick -- tests/homepage.spec.ts
npm run test:quick -- tests/homepage.spec.ts:54
npm run test:quick -- --grep 'audiences link'

# Let Jev rank relevant Chromium spec files for the current working-tree changes.
# This is an advisory, partial smoke pass; it needs OPENROUTER_API_KEY exported in the calling environment.
npm run test:jev

# Run pure rendering/scorecard logic and the Worker submission-service suite.
# Starts no site server or browser; the one browser-backed render case is omitted.
npm run test:logic
```

`test:quick` uses Chromium only and excludes tests explicitly tagged `[production]` because they need the built Pages preview. `test:logic` runs only `render.spec.ts` and `submission-service.spec.ts` and excludes the browser-backed resource-page test. Both use two workers, skip video, and omit traces; they intentionally provide partial, faster feedback. Use `test:quick` with a focused file/line/filter rather than running every Chromium test.

Export `OPENROUTER_API_KEY` in your calling environment before running `test:jev`. The command invokes Node directly and does not load shell startup files.

`test:jev` lists the eligible Chromium quick-test candidates, sends only changed file paths and test filenames/titles (never source contents) to Jev through the [OpenRouter TypeSafe System One endpoint](https://openrouter.ai/docs/guides/community/typesafe-sdk), and runs directly changed eligible specs plus up to three Jev-ranked relevant specs. It reports changed specs outside its quick scope (for example, built-production or logic-project tests); run those through the appropriate full or logic command. It uses `typesafe/jev-1.13`; a request failure stops before tests start, and reported latency/cost are visible when available. The scores are relevance judgments, not correctness guarantees. This command is intentionally a small **partial** feedback loop; it cannot waive full verification.

## Hub and version contract

The built Pages output has three extra specs: `tests/hub.spec.ts` (the hub
lists exactly the folders under `versions/`, each opens, previews exist, it
works without scripts), `tests/version-contract.spec.ts` (the small contract
every version must pass: `noindex`, a readable page or Current's status when
scripts are off, working internal links, accessibility smoke, and review mode
with version-scoped feedback) and `tests/versions.spec.ts` (discovery, the scaffold, the import
rules and CI selection; it needs no server). Set `VERSIONS=slug-a,slug-b`
(`all` or `none` also work) to narrow the contract to some versions, as CI does
for changes that only touch version folders. `npm run build` captures the hub
previews with Chromium; it needs the browsers installed.

## Full local verification

```sh
npm run test:full
```

This runs the unit, Chromium, Firefox, and WebKit projects headlessly with two workers. The native review-tab capture runs only on the hosted Linux virtual display. Local review tests cover the same capture logic with controlled media frames. The visitor scene tests open Current without review mode and wait for the live canvas before exercising it. The suite keeps failure screenshots and disables local video and traces by default. Set `PW_TRACE=on` when a local trace is needed. For release/PR validation, run the other repository gates as appropriate:

```sh
npm run lint
npm run typecheck
npm run worker:check
npm run build
```

Do not use a green `test:quick` or `test:logic` result as evidence that unrun projects, production-page behavior, accessibility, or browser-engine-specific behavior passed.

## Performance experiments

For worker-count or recording experiments, freeze the commit and test selection; compare the same tests with one setting changed at a time. Report wall time and failures, and measure the test process tree—not only the parent process—when comparing CPU or memory. Keep all browser engines and assertions in the full gate.

For an observable full run without recording-overhead changes:

```sh
DEBUG=pw:webserver PLAYWRIGHT_JSON_OUTPUT_FILE=/tmp/playwright-results.json \
  npm run test:full -- --reporter=line,json
node scripts/summarize-playwright-timings.mjs /tmp/playwright-results.json
```

Server logs expose startup/build time; JSON includes each attempt, project,
duration and worker. Test-duration sums overlap across workers and are not wall
time. For resource comparisons, sample the entire descendant process tree;
summed RSS can double-count shared pages. Use a temporary step reporter when
individual browser operations need attribution rather than enabling traces in
only one comparison arm.

The Pages workflow assigns the full Playwright inventory to 18 jobs using
historical case durations from successful runs. Only explicitly parallel
files without file or suite hooks are eligible for test-level splitting. Other
files stay together. The longest One scene walk gets a job to itself so that
its renderer does not compete with a second test on the same runner. The hosted
comparison uses three workers with one per browser engine to test whether
mixed-engine scheduling reduces renderer contention. Each job computes the same
complete assignment before selecting its portion. The assignment checks exact Playwright test IDs and
includes all configured projects. Browser jobs reuse the test build only on an
exact cache hit for the build inputs, with the fixture submission endpoint. The
Pages artifact uses a fresh production build in parallel with
`main` verification, and deployment still requires both the artifact and the
`verify` gate.

To list or run the same shard locally:

```sh
CI=1 PW_BALANCED_SHARDS=1 npm test -- --list --shard=1/18
CI=1 PW_BALANCED_SHARDS=1 npm test -- --workers=3 --shard=1/18
```

Drawing readiness polls use 100ms intervals at measured slow animation waits,
without shortening their failure timeouts or changing motion. This avoids
Playwright's increasing polling backoff after a drawing has already settled.
The phone contrast audit visits every reveal and checks its revealed class and
full opacity instead of guessing readiness with a timed scroll sweep. Deliberate
motion-observation windows remain part of their regression scenarios.
Accessibility scans re-center each target while polling its actual revealed
state, so earlier entrances moving the layout cannot strand a target outside
the observation band. Final opacities are verified together so independent
entrance durations overlap; no reveal state is forced.
Contributor drawing scenarios set the intended motion preference before their
first navigation rather than loading the same page twice.
Resize-during-transition scenarios let a wide rail jump land at its selected
article before the next resize. They do not scroll the shared sticky drawing,
which can navigate to a different article in this scroll-controlled section.
