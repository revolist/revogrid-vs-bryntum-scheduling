# RevoGrid vs Bryntum scheduling examples

A local, reproducible comparison of two event timelines on the same release-booking fixture, plus a separate RevoGrid Gantt project-planning reference. The objective is to show what each interaction does, not compute a vendor score.

## Run locally

Use Node 24 (the repository pins 24.13.0) and pnpm 10.5.2. No private registries or tokens are required for this evaluation build.

    corepack enable
    pnpm install --frozen-lockfile
    pnpm exec playwright install chromium
    pnpm dev --host 127.0.0.1

Open [the local comparison](http://127.0.0.1:5173/revogrid-vs-bryntum-scheduling/). For tests and a local build:

    pnpm test:e2e
    pnpm build
    pnpm preview --host 127.0.0.1

The optional BROWSER_EXECUTABLE test variable selects an externally installed Chromium; use the Playwright-managed browser for closest reproduction. Tests pin UTC. Use a UTC browser context for exact date-based Bryntum interaction repros. Reload the page to reset the fixture.

| Surface | Exact build | Tier |
|---|---|---|
| RevoGrid Event Scheduler | Core 4.35.0; scheduler-trial and rv-pro-trial 4.11.1 | Public evaluation packages; [Pro Advanced](https://rv-grid.com/jsscheduler) for production |
| RevoGrid Gantt reference and engine cases | Core 4.35.0; gantt-trial and rv-pro-trial 4.11.1 | Public evaluation packages; Pro Advanced for production |
| Bryntum Scheduler | @bryntum/scheduler-enterprise and @bryntum/core-enterprise 8.0.3 | Commercial Enterprise; the local trial needs no license key |

RevoGrid trial dependencies use the official content-addressed registry URLs; installation is anonymous and the lockfile pins integrity. The demo source is MIT. That does **not** license the commercial dependencies for redistribution. Do not publish the local commercial-evaluation build. The existing public Pages pipeline builds in pages mode, which excludes the new Bryntum vendor bundle.

## Reproduce the differences

- **Shared release fixture:** five resources, six logical events, August 3–9, 2026, day resolution; event end timestamps are exclusive. Drag Hotfix deploy from Alex to Nina on Wednesday. Attempt Friday next: Nina is unavailable. Initial overlap is permitted but marked. Release notes appears on both Sam and Lisa because it has two assignments, not two copied events.
- **Edit the bookings:** double-click a bar, change its title, and save. Try resizing from a bar edge, dragging from an empty slot to create, and deleting. Both implementations use their native editors.
- **Schedule calendar:** try moving Ravi’s Regression pass to Saturday. The booking rule rejects it rather than snapping it to Monday. RevoGrid uses its resource calendar; Bryntum’s operational fixture uses resource time ranges and application validation. This is not a test of Bryntum Enterprise engine calendar recalculation.
- **Recurrence and links:** RevoGrid’s button generates three daily readiness checks from a template. In Bryntum, create a readiness check on Lisa’s Monday row and choose Repeat → Daily for the native recurring master. The operational link is visual only, not a rescheduling rule. See the article matrix for coverage of different recurrence and dependency models.
- **Virtualization smoke:** use the virtualization link for 500 resources and 2,000 events shared by both event timelines. Scroll through rows and verify virtual rendering. No timing ranking: trial overhead, styles and browser conditions differ.
- **Read-only HTTP:** use the HTTP fixture link to load the same weekly data through RevoGrid’s remote loaders and Bryntum’s native project transport. Available through the local Vite server and preview; no server writeback or authentication is implied.
- **Gantt:** run engine cases #1, #2, #5, #6, #10, and #13 from the Gantt section. The resource planning view and automatic task scheduling are deliberately not passed off as Event Scheduler features.

See the [13-scenario coverage matrix and article corrections](docs/article-coverage.md), [local QA record](docs/validation.md) and [suggested article updates](docs/for-bryntum.md). The historical companion repository linked from the deployed site is separate and unchanged.
