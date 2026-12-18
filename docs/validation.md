# Local QA and remaining differences

## Before → after

| Capability | Repository before | Local comparison now |
|---|---|---|
| Product and versions | RevoGrid Core 4.24.2 with legacy enterprise trial 2.4.0; Gantt and Event Scheduler shown, no Bryntum package | RevoGrid Core 4.35.0, Scheduler/Pro/Gantt trials 4.11.1; Bryntum Scheduler/Core Enterprise 8.0.3. Dedicated Scheduler on both operational timelines. |
| Editing and assignments | One cross-resource move; one blocked drag; no paired CRUD or assignment assertion | Matching release data and native editors; tested create/edit/delete/resize, cross-resource reassignment, half-open blocking, one logical event on two resource rows. |
| Calendar and conflicts | Friday availability exception and overlap indication | Exact same operational closed times; native RevoGrid booking calendar and error rules, explicit Bryntum validators, permitted overlap flagged on both. Separate Gantt engine diagnostics, no dialog parity assumed. |
| Recurrence | No example | RevoGrid generates three daily records from a template; Bryntum repeats a native recurring booking within the visible week. Both are supported, but not the same persistence model. |
| Backend integration | Static fixture only | Local read-only endpoint: RevoGrid range loaders and Bryntum native project load receive the same source records. Server mutation persistence, rollback, and pagination are not benchmarked. |
| Large data and layout | Five resources; narrow fixed resource columns | Same 500 resources/2,000 events on both, bounded viewport nodes and reachable record 500. Both show a 144px resource column at 375px. |
| Article replay | No 13-scenario cross-reference | Full matrix, focused RevoGrid Gantt reproductions and separate Bryntum upstream harness runner. Historical results remain in their original scope. |

## QA environment and interpretation

- Local Linux, Node 24.24.0, pnpm 10.5.2, Vite 7.3.5, Playwright 1.59.1, Chromium 158.0.8127.0. Browser interactions use UTC. Local build tests use Vite preview (SCHEDULER_TEST_PREVIEW=1); default tests also work with the Vite development server.
- Baseline clean source install blocked by 401 on a GitHub Packages–locked dependency. An independent reviewer ran the three original tests unchanged against a localhost mirror of the deployed bundle: 3/3 passed. This is deployed behavior, not a clean rebuild of the historical source.
- The separate Bryntum 8.0.3 harness replay verified a substantive engine, DOM, or pointer outcome for **13/13** original cases, with no warning/error console events or page errors. This is a one-vendor replay, not an all-case RevoGrid score. See [the upstream reproduction instructions](bryntum-verification.md).
- Independent production smoke at 1280×720 and 375×812 covered the small and large datasets and both end-of-range views. No observed browser JS errors, warning/error console events, failed asset responses, or page-level overflow in these checks. This is viewport coverage, not touch-device certification.
- The initial eager candidate materially increased route startup in a local screening run. Deferring Bryntum and Gantt until their panes approach the viewport and engine probes until click reduced the first scheduling JavaScript chunk from about 5.93 MB to 3.36 MB uncompressed (2.01 to 1.15 MB gzip). Vite still warns about large chunks. The reviewer verified that the two vendor bundles and the engine-probe module do not download on initial render.
- In five alternating, 1280×720 cold local Chromium context pairs after lazy-loading, median first RevoGrid event DOM plus two animation frames was **483 ms baseline mirror vs 693 ms candidate**, with the candidate faster in two pairs. These are variable, unthrottled, localhost **route** observations, not library performance, production timings or a publishable vendor ranking. Paid builds, additional engines and sustained frame timing were not compared.

## Real differences and unverified behavior

- Gantt's task calendar did not automatically adopt the assigned resource's Tue–Thu calendar in the reproduced case. Bryntum Enterprise did. RevoGrid Scheduler's calendar blocking is a separate capability.
- The reproduced RevoGrid Gantt schedule keeps existing authored successor dates when its predecessor moves earlier; Bryntum's original configuration pulls the chain earlier. Both propagate the tested later changes where applicable. Scheduler dependencies in this comparison are visual links; an operational booking doesn't move other bookings.
- RevoGrid Gantt names pin and constraint conflicts in structured output. An equivalent guided resolution UI, linked capacity histogram, exact weekend rollover and undo of a full historical cascade were not established in RevoGrid. Do not equate these with basic booking validation, calendar shading or single-event undo.
- RevoGrid and Bryntum used different documented staffing policies for the 32-hour task. Compare like-for-like policy before drawing a correctness conclusion.
- The native RevoGrid editor is keyboard-operable once open; keyboard opening/navigation parity with Bryntum is not established by this fixture. Full editor replacement, touch and assistive-technology audits remain out of scope of the completed checks.
- Bryntum event timestamps remained correct in the targeted non-UTC resize check, but its accessible labels used browser-local time despite UTC view/project setup. See [Bryntum QA](bryntum-verification.md). Core/Community availability is vendor-documented; neither lower-tier runtime nor either vendor’s licensed production package was tested.
