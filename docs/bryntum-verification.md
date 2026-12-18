# Verify the Bryntum results independently

The operational comparison imports `Scheduler` from `@bryntum/scheduler-enterprise@8.0.3`. It also declares `@bryntum/core-enterprise@8.0.3` for the vendor's Font Awesome assets. Packages install from public npm. The paid package can run without a key for evaluation; redistribution and production use require the appropriate commercial license. The separate Pages build does not distribute Bryntum.

The weekly operational fixture uses fixed-date bookings: dragging a booking does not schedule other work. Same-row collisions remain bookable, are stacked natively, and are colored using the app's overlap marker. Resource time-range overlays alone are visual on Bryntum, so the example applies the shared half-open interval policy in its edit, create, drag and resize hooks. A booking ending exactly when a block begins is permitted. Nina's Friday and Ravi's weekend are not a demonstration of Enterprise calendar propagation.

To try recurrence on the same timeline, drag a one-day range on Lisa's row on Monday Aug 3, name it **Daily readiness**, choose **Repeat → Daily**, and save. Seven occurrences appear during the displayed week. Use the separate RevoGrid example to assess how the two recurrence workflows differ. The Lisa recurrence demonstration does not claim that booking validation checks every future occurrence.

The Chrome runtime check used a fixed UTC project and time axis. Preserving the event-relative snap interval produced the same UTC model timestamps in browsers configured to UTC, America/New_York, and Asia/Kolkata, but Bryntum 8.0.3's native accessible event labels still formatted the time in the browser's zone. Example: the model's Aug 5 00:00 UTC start was announced as Aug 4 8 PM in New York. Treat that as a date-label discrepancy, not an instant change.

## Original article fixture: separate engine audit

The original thirteen examples belong to [Bryntum's article harness](https://github.com/bryntum/bryntum-vs-revogrid-scheduling/tree/0ec247db45b6efe948831044603efab7dad64ff6), not this repository. Do not equate this application's release fixture with those scenarios or publish the upstream code as part of this comparison.

In a temporary working directory:

```sh
git clone https://github.com/bryntum/bryntum-vs-revogrid-scheduling.git
cd bryntum-vs-revogrid-scheduling
git checkout --detach 0ec247db45b6efe948831044603efab7dad64ff6
cd bryntum
npm install --save-exact @bryntum/scheduler-enterprise@8.0.3 @bryntum/core-enterprise@8.0.3
npm run dev -- --host 127.0.0.1
```

With this comparison repository's packages and Playwright Chromium installed, run from its root:

```sh
node scripts/check-bryntum-article.mjs http://127.0.0.1:5180/
```

The runner mounts all 13 scenarios, verifies their record counts and exact Bryntum stylesheet version, and checks a substantive engine, DOM, or pointer outcome for each article case in Chromium. It does not replay every manual substep or score parity across mismatched surfaces.

| Article case | 8.0.3 local engine observation |
| --- | --- |
| 1. Tue–Thu per-resource calendar | Illustration pass starts Aug 4 09:00 and ends Aug 6 17:00 UTC. |
| 2. Earlier predecessor | Moving Contract draft from Aug 7 to Aug 6 moves Countersign from Aug 11 to Aug 10, preserving the one-day working-time lag. |
| 3–4. Resource utilization and over-allocation | Both variants display ten rendered histogram cells, capacity lines and eight overallocated bars. The test does not automate dragging against the histogram. |
| 5. Pinned date conflict | Extending Prepare board pack crosses Board review's Must-Start-On date and opens a dialog naming both tasks and the dependency, with four resolution choices. This verifies the dialog, not the result of applying each choice. |
| 6. Dependency cycle | The current dependency validator returns false for adding Run tests → Configure ports. The check does not assert UI wording or remedies. |
| 7. Horizontal drag and cascade | Dragging the Kickoff workshop one day later starts the three task chain on Aug 4, Aug 6, and Aug 11. |
| 8. Working-time snapping | Dragging the Pre-release audit toward Sat Aug 8 lands at Mon Aug 10 09:00 and preserves two working days, ending Tue Aug 11 at 17:00. |
| 9. Cross-resource reassignment | Vertically dragging Hotfix deploy changes its assignment from Alex to Nina without changing its timestamps. |
| 10. Assign a second resource | Data migration keeps 32 hours and its original date span; allocation changes from 100% to 50% + 50%. The fixture uses Bryntum's Fixed Duration + Effort Driven policy. |
| 11. Multiple assignments | Integration spike has two assignment records and two rendered bars, one per resource. This check is not a test of editing percentages. |
| 12. Transactional cascade undo | Moving Spec from Aug 3 to Aug 10 cascades all three tasks. One STM undo restores every exact start and end instant. |
| 13. Manually scheduled event | Moving Build pipeline to Aug 10 moves Deploy staging to Aug 13; Maintenance window still starts Aug 12 at 00:00 and ends at 08:00 UTC. |

See the [Bryntum 8.0.3 changelog](https://bryntum.com/docs/guide/Scheduler/changelog) and [edition matrix](https://bryntum.com/docs/guide/Scheduler/basics/feature-availability) for vendor documentation.
