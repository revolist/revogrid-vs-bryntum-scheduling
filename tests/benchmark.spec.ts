import type { GanttPlugin } from '@revolist/gantt';
import type { EventSchedulerPlugin } from '@revolist/scheduler';
import { expect, test, type Locator, type Page } from '@playwright/test';

const hotfix = (page: Page) =>
  page.locator('[data-event-scheduler-event-id="hotfix-deploy"]').first();

const cell = (page: Page, resource: string, date: string) =>
  page
    .locator(
      `[data-event-scheduler-resource="${resource}"]` +
        `[data-event-scheduler-date="${date}"]` +
        '[data-event-scheduler-slot="0"]:visible',
    )
    .first();

async function drag(page: Page, source: Locator, target: Locator) {
  await source.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  await expect(source).toBeVisible();
  await expect(target).toBeVisible();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error('Missing drag geometry');

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 12,
  });
  await page.mouse.up();
}

async function projectedHotfix(page: Page) {
  return page.locator('#event-scheduler-grid').evaluate(async (grid: HTMLRevoGridElement) => {
    const plugins = await grid.getPlugins();
    const scheduler = plugins.find(
      (plugin): plugin is EventSchedulerPlugin => typeof (plugin as EventSchedulerPlugin).getProjection === 'function',
    );
    return scheduler?.getProjection()?.events.find(
      event => event.id === 'hotfix-deploy',
    );
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#event-scheduler-grid')).toBeVisible();
});

test('shows the Gantt resource view and dedicated Scheduler', async ({ page }) => {
  await expect(page.locator('#gantt-surface')).toHaveAttribute(
    'data-plugin',
    'GanttPlugin',
  );
  await expect(page.locator('#scheduler-surface')).toHaveAttribute(
    'data-plugin',
    'EventSchedulerPlugin',
  );
  await expect(page.locator('#gantt-surface code')).toContainText('GanttPlugin');
  await expect(page.locator('#scheduler-surface code')).toContainText(
    'EventSchedulerPlugin',
  );

  await page.locator('#gantt-mount').scrollIntoViewIfNeeded();
  await expect(page.locator('#gantt-grid')).toBeVisible();
  await expect(page.locator('#gantt-grid')).toContainText('Alex Morgan');
  await expect(page.locator('#gantt-grid')).toContainText('Lisa Wong');
  await expect(page.locator('#gantt-grid')).toContainText('200% max');
  const state = await page.evaluate(async () => {
    const gantt = document.querySelector<HTMLRevoGridElement>('#gantt-grid')!;
    const scheduler = document.querySelector<HTMLRevoGridElement>('#event-scheduler-grid')!;
    const ganttPlugins = await gantt.getPlugins();
    const schedulerPlugins = await scheduler.getPlugins();
    return {
      ganttPlugin: ganttPlugins.some(
        plugin => typeof (plugin as GanttPlugin).applyGantt === 'function',
      ),
      schedulerPlugin: schedulerPlugins.some(
        (plugin): plugin is EventSchedulerPlugin => typeof (plugin as EventSchedulerPlugin).getProjection === 'function',
      ),
      resourcePlanning: gantt.gantt?.resourcePlanning,
      schedulerView: scheduler.eventScheduler?.view,
    };
  });

  expect(state).toMatchObject({
    ganttPlugin: true,
    schedulerPlugin: true,
    schedulerView: 'resourceTimeline',
    resourcePlanning: {
      enabled: true,
      loadGranularity: 'day',
      capacityDisplay: 'line',
      overAllocationDisplay: 'highlight',
    },
  });

  await expect(page.locator('.event-scheduler-resource-cell__name')).toHaveText([
    'Alex Morgan',
    'Nina Patel',
    'Ravi Chen',
    'Sam Ortiz',
    'Lisa Wong',
  ]);

  const scheduler = page.locator('#event-scheduler-grid');
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();

  const timeline = scheduler.locator(
    'revogr-viewport-scroll.rgCol:not([row-header])',
  );
  await expect.poll(() => timeline.evaluate(
    (element) => element.scrollWidth > element.clientWidth,
  )).toBe(true);

  await timeline.hover();
  await page.mouse.wheel(240, 0);
  await expect.poll(() => timeline.evaluate(
    (element) => element.scrollLeft,
  )).toBeGreaterThan(0);
});

test('moves Hotfix deploy from Alex to Nina', async ({ page }) => {
  await drag(page, hotfix(page), cell(page, 'nina', '2026-08-05'));

  await expect(
    page.locator(
      '[data-event-scheduler-event-id="hotfix-deploy"]' +
        '[data-event-scheduler-resource-id="nina"]',
    ),
  ).toBeVisible();
  await expect(page.locator('#status')).toContainText('Nina Patel');
  await expect.poll(() => projectedHotfix(page)).toMatchObject({
    resourceId: 'nina',
    startDateTime: '2026-08-05T00:00:00.000Z',
    endDateTime: '2026-08-06T00:00:00.000Z',
  });
});

test('marks overlap and rejects a blocked-time drop', async ({ page }) => {
  const unavailableLegend = page.locator('.blocked');
  await expect(unavailableLegend).toHaveText('Pink = unavailable');
  await expect(unavailableLegend).toHaveCSS(
    'background-color',
    'rgb(253, 232, 232)',
  );
  await expect(unavailableLegend).toHaveCSS('background-image', 'none');

  await expect(hotfix(page)).toHaveAttribute(
    'data-event-scheduler-conflict-types',
    /overlap/,
  );

  const blocked = cell(page, 'nina', '2026-08-07');
  await expect(blocked).toHaveAttribute(
    'data-event-scheduler-availability-kind',
    'blocked',
  );

  const before = await projectedHotfix(page);
  await drag(page, hotfix(page), blocked);
  expect(await projectedHotfix(page)).toEqual(before);
  await expect(hotfix(page)).toHaveAttribute(
    'data-event-scheduler-resource-id',
    'alex',
  );
});

test('uses one event on two resource rows and marks over-capacity', async ({ page }) => {
  const notes = page.locator('[data-event-scheduler-event-id="release-notes"]');
  await expect(notes).toHaveCount(2);
  await expect(notes.and(page.locator('[data-event-scheduler-resource-id="sam"]'))).toBeVisible();
  await expect(notes.and(page.locator('[data-event-scheduler-resource-id="lisa"]'))).toBeVisible();
  await expect(hotfix(page)).toHaveAttribute('data-event-scheduler-conflict-types', /resource-over-capacity/);
});

test('deletes an event assigned to multiple resources', async ({ page }) => {
  const notes = page.locator('[data-event-scheduler-event-id="release-notes"]');
  await expect(notes).toHaveCount(2);
  await notes.first().dblclick();
  const dialog = page.getByRole('dialog').filter({ has: page.getByRole('textbox', { name: 'Title' }) });
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(notes).toHaveCount(0);
  await expect(page.getByText(/references unknown event/)).toHaveCount(0);
});

test('rejects a move into Ravi’s closed weekend without rescheduling', async ({ page }) => {
  const regression = page.locator('[data-event-scheduler-event-id="regression-pass"]').first();
  await expect(cell(page, 'alex', '2026-08-08')).not.toHaveAttribute('data-event-scheduler-availability-kind', 'closed');
  const saturday = cell(page, 'ravi', '2026-08-08');
  await expect(saturday).toHaveAttribute('data-event-scheduler-availability-kind', 'closed');
  const before = await regression.boundingBox();
  await drag(page, regression.locator('button'), saturday);
  await expect(regression).toHaveAttribute('data-event-scheduler-resource-id', 'ravi');
  expect((await regression.boundingBox())?.x).toBe(before?.x);
});

test('moving a visual predecessor does not cascade its successor', async ({ page }) => {
  const handoff = page.locator('[data-event-scheduler-event-id="design-handoff"]').first();
  const before = await projectedHotfix(page);
  // Drag from the first day of this two-day bar, not its middle boundary.
  await handoff.scrollIntoViewIfNeeded();
  await cell(page, 'nina', '2026-08-05').scrollIntoViewIfNeeded();
  const source = await handoff.boundingBox();
  const target = await cell(page, 'nina', '2026-08-05').boundingBox();
  if (!source || !target) throw new Error('Missing timeline geometry');
  await page.mouse.move(source.x + source.width / 4, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => (await handoff.boundingBox())?.x).toBeGreaterThan(source.x);
  expect(await projectedHotfix(page)).toEqual(before);
});

test('native editor saves edits and deletes a record; keyboard cancels the dialog', async ({ page }) => {
  await hotfix(page).dblclick();
  const dialog = page.getByRole('dialog').filter({ has: page.getByRole('textbox', { name: 'Title' }) });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Edited hotfix');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(hotfix(page)).toContainText('Edited hotfix');
  await hotfix(page).dblclick();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(hotfix(page).locator('button')).toBeVisible();
  await hotfix(page).dblclick();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(hotfix(page)).toHaveCount(0);
});

test('creates a draft by dragging and commits it using the editor', async ({ page }) => {
  await drag(page, cell(page, 'sam', '2026-08-06'), cell(page, 'sam', '2026-08-07'));
  const dialog = page.getByRole('dialog').filter({ has: page.getByRole('textbox', { name: 'Title' }) });
  await expect(dialog.getByRole('heading', { name: 'New event' })).toBeVisible();
  const sections = dialog.locator('section');
  await expect(sections.first()).toBeVisible();
  await expect(sections.first()).toHaveCSS('border-top-width', '0px');
  await expect(sections.first()).toHaveCSS('margin-top', '0px');
  await dialog.getByRole('textbox', { name: 'Title' }).fill('New planning check');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-event-scheduler-event-id]').filter({ hasText: 'New planning check' })).toBeVisible();
});

test('resizes a one-day event without changing its start', async ({ page }) => {
  await drag(page, hotfix(page).locator('.event-scheduler-event__resize--timeline-end'), cell(page, 'alex', '2026-08-06'));
  await expect.poll(() => projectedHotfix(page)).toMatchObject({
    resourceId: 'alex', startDateTime: '2026-08-05T00:00:00.000Z', endDateTime: '2026-08-07T00:00:00.000Z',
  });
});

test('materializes a daily series once', async ({ page }) => {
  const create = page.getByRole('button', { name: 'Create 3 daily readiness checks' });
  await create.click();
  await expect(page.locator('#series-status')).toContainText('Created 3 daily occurrences');
  await expect(page.locator('[data-event-scheduler-event-id]').filter({ hasText: 'Release readiness check' })).toHaveCount(3);
  await expect(create).toBeDisabled();
});

test('Gantt engine distinguishes authored dates from manual pin conflicts', async ({ page }) => {
  await page.getByRole('button', { name: 'Run Gantt engine cases 2 and 13' }).click();
  await expect(page.locator('#gantt-case-results')).toContainText('pinCollision');
  const data = JSON.parse((await page.locator('#gantt-case-results').textContent())!);
  expect(data.lagBaseline.tasks[1].startDate).toContain('2026-08-11');
  expect(data.lagEarlier.tasks[1].startDate).toContain('2026-08-11');
  expect(data.lagLater.tasks[1].startDate).toContain('2026-08-12');
  expect(data.lagLater.tasks[2].startDate).toContain('2026-08-13');
  expect(data.pinBaseline.conflicts).toEqual([]);
  expect(data.pinCollision.tasks[1].startDate).toContain('2026-08-13');
  expect(data.pinCollision.tasks[2]).toMatchObject({
    startDate: '2026-08-12', endDate: '2026-08-12', scheduleOrigin: 'manual',
  });
  expect(data.pinCollision.conflicts).toContainEqual(expect.objectContaining({
    code: 'manual-dependency-violation', requiredStartDate: '2026-08-17', resolvedStartDate: '2026-08-12',
  }));
});

test('large fixture renders virtual rows in both views without rendering all records', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('./?scale=1');
  const revo = page.locator('#event-scheduler-grid');
  const bryntum = page.locator('#bryntum-mount');
  const revoRows = revo.locator('.event-scheduler-resource-cell__name');
  const bryntumRows = bryntum.locator('.b-grid-row[data-id]');
  await expect(revoRows.filter({ hasText: /^Release team 1$/ })).toBeVisible();
  await bryntum.scrollIntoViewIfNeeded();
  await expect(bryntumRows.getByText('Release team 1', { exact: true })).toBeVisible();
  expect(await revoRows.count()).toBeLessThan(80);
  expect(await bryntumRows.count()).toBeLessThan(100);
  const revoScroll = page.locator('#scheduler-mount .vertical-inner.scroll-rgRow').first();
  const bryntumScroll = page.locator('#bryntum-mount .b-grid-body-container.b-vertical-overflow');
  await revoScroll.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(page.locator('[data-event-scheduler-event-id="task-500-1"]')).toBeVisible();
  await bryntumScroll.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(bryntum.locator('[data-event-id="task-500-1"]')).toBeVisible();

});

test('both schedulers load the same read-only release data over HTTP', async ({ page }) => {
  const requestUrls: string[] = [];
  page.on('response', response => {
    if (response.ok() && response.url().includes('/api/scheduler-fixture')) requestUrls.push(response.url());
  });
  await page.goto('./?remote=1');
  await expect(page.locator('#status')).toContainText('loaded over HTTP');
  const bryntum = page.locator('#bryntum-mount');
  await expect(hotfix(page)).toBeVisible();
  await bryntum.scrollIntoViewIfNeeded();
  await expect(bryntum.locator('[data-event-id="hotfix-deploy"]')).toBeVisible();
  await expect(page.locator('[data-event-scheduler-event-id="release-notes"]')).toHaveCount(2);
  await expect(bryntum.locator('[data-event-id="release-notes"]')).toHaveCount(2);
  expect(requestUrls.some(url => url.includes('kind=events') && url.includes('start='))).toBe(true);
  expect(requestUrls.some(url => url.includes('format=bryntum'))).toBe(true);
  await hotfix(page).dblclick();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await bryntum.locator('.b-sch-event-wrap[data-event-id="hotfix-deploy"]').dblclick();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('375-pixel layout fits without page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('./');
  await page.locator('#bryntum-mount').scrollIntoViewIfNeeded();
  await expect(page.locator('#bryntum-mount .b-sch-event').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await expect(page.locator('#event-scheduler-grid .event-scheduler-resource-cell__name').first()).toBeAttached();
});

test('Gantt engine reports resource-calendar, constraint, cycle and effort behavior separately', async ({ page }) => {
  await page.getByRole('button', { name: 'Run Gantt engine cases 1, 5, 6 and 10' }).click();
  const output = page.locator('#gantt-case-results');
  await expect(output).toContainText('effortTwo');
  const data = JSON.parse((await output.textContent())!);
  expect(data.workerCalendar.tasks[0]).toMatchObject({
    duration: 3, endDate: '2026-08-05',
  });
  expect(data.workerCalendar.tasks[0].startDate).toContain('2026-08-03');
  expect(data.constraintCollision.conflicts).toContainEqual(expect.objectContaining({
    code: 'dependency-constraint-conflict', requiredStartDate: '2026-08-14', resolvedStartDate: '2026-08-12',
  }));
  expect(data.cycle.ok).toBe(false);
  expect(data.cycle.issues).toContainEqual(expect.objectContaining({
    code: 'dependency-cycle', taskIds: ['f1', 'f2'],
  }));
  expect(data.effortOne.tasks[0]).toMatchObject({ duration: 4, workHours: 32, endDate: '2026-08-06' });
  expect(data.effortTwo.tasks[0]).toMatchObject({ duration: 2, workHours: 32, endDate: '2026-08-04' });
});
