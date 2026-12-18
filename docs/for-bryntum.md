# RevoGrid Scheduler comparison: suggested article updates

Checked December 18, 2026 against RevoGrid Core 4.35.0, public Scheduler/Gantt/Pro trial 4.11.1, and Bryntum Scheduler Enterprise 8.0.3. We separated the historical Gantt comparison from the current Event Scheduler comparison, and we did not assign a new overall score.

**Update the product framing and the reassignment result.** The current [RevoGrid Scheduler page](https://rv-grid.com/jsscheduler) links directly to the dedicated [Event Scheduler demo](https://rv-grid.com/demo/event-scheduler), not the Gantt resource-planning view. The dedicated Scheduler has interactive resource rows: drag Hotfix deploy from Alex to Nina on Wednesday Aug 5 and the new resource is committed without a date change. The demo also rejects a move into Nina’s unavailable Friday slot. This does not change the original Gantt finding.

**Qualify the manual-pin result for the current Gantt engine.** In the local case #13 replay, moving Build pipeline to Aug 10 pushes Deploy staging to Aug 13. Maintenance window stays on Aug 12; the engine returns manual-dependency-violation, with an Aug 17 dependency requirement. This tests focus-task engine behavior, not a conflict-resolution dialog or an exact replay of the original UI.

**Keep the genuine differences.** In case #1, Bryntum Enterprise schedules Illustration pass Tue–Thu using the worker’s calendar. The distinct Gantt focus fixture still gives RevoGrid Mon–Wed when only the worker’s calendar is changed. In case #2, Bryntum moves Countersign to Aug 10 when Contract draft moves earlier; RevoGrid’s focus fixture holds the authored Aug 11. RevoGrid Event Scheduler’s booking validation is not either type of automatic rescheduling.

**Describe recurrence without equating different models.** Current RevoGrid Scheduler can generate daily/weekly occurrences from a template and work with the resulting series. Bryntum uses a recurring event master and occurrence/exception controls. Both exist; the workflows and persisted models differ.

The included [coverage matrix](article-coverage.md) distinguishes all 13 scenarios, the required Bryntum tiers and how each claim was checked. The [local QA record](validation.md) lists versions, test limits, and route-performance checks; it is not a vendor speed ranking. The source-only project installs its evaluation dependencies separately and was not published.
