import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

// Run against a local checkout of Bryntum's article harness (see docs/bryntum-verification.md).
// The upstream source and its dependencies are not vendored here.
const url = new URL(process.argv[2] ?? 'http://localhost:5180/');
assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Use the local article harness');
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, timezoneId: 'UTC' });
  const errors = [];
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) errors.push(msg.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url.href);
  await page.waitForFunction(() => window.project?.eventStore.count > 0);
  const cssVersion = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--bryntum-version').trim().replaceAll('"', ''),
  );
  assert.equal(cssVersion, '8.0.3');
  const scenarioIds = await page.locator('#scenario option').evaluateAll(nodes => nodes.map(node => node.value));
  assert.equal(scenarioIds.length, 13);
  for (const id of scenarioIds) {
    await page.selectOption('#scenario', id);
    const count = await page.evaluate(async () => {
      await window.project.commitAsync();
      return { events: window.project.eventStore.count, resources: window.project.resourceStore.count };
    });
    assert.equal(count.resources, 10);
    assert.ok(count.events >= 12);
    console.log('Mounted', id, count);
    if (['overallocation', 'utilization-view'].includes(id)) {
      await page.locator('.b-overallocated').first().waitFor();
      const cells = await page.locator('.b-resource-histogram-cell').count();
      const overallocated = await page.locator('.b-overallocated[data-series="effort"]').count();
      const capacityLines = await page.locator('path[data-id="maxEffort"]').count();
      assert.equal(cells, 10);
      assert.equal(overallocated, 8);
      assert.ok(capacityLines > 0);
      console.log('Histogram check', id, { cells, overallocated, capacityLines });
    }
    if (id === 'constraint-conflict') {
      await page.evaluate(() => { void window.project.eventStore.getById('f1').setEndDate(new Date('2026-08-13T17:00:00Z')); });
      const heading = page.getByText('Scheduling conflict', { exact: true });
      await heading.waitFor();
      const body = await page.locator('body').innerText();
      for (const text of [
        /Board review.*Must-Start-On.*conflicting with Dependency.*Prepare board pack/,
        /Remove .*Must-Start-On.* constraint/, /Deactivate dependency/,
        /Remove dependency/, /Cancel the change and do nothing/,
      ]) assert.match(body, text);
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await heading.waitFor({ state: 'hidden' });
      await page.evaluate(() => window.project.commitAsync());
      console.log('Constraint dialog check', id, 'named conflict and four options');
    }
    if (id === 'undo-cascade') {
      await page.waitForFunction(() => window.project.stm.autoRecord);
      const result = await page.evaluate(async () => {
        const { project } = window;
        const { stm } = project;
        const take = () => ['f1', 'f2', 'f3'].map(id => {
          const event = project.eventStore.getById(id);
          return [event.startDate.toISOString(), event.endDate.toISOString()];
        });
        const before = take();
        stm.autoRecord = false;
        stm.startTransaction('Move spec');
        await project.eventStore.getById('f1').setStartDate(new Date('2026-08-10T09:00:00Z'));
        await project.commitAsync();
        stm.stopTransaction();
        const moved = take();
        const canUndo = stm.canUndo;
        await stm.undo();
        await project.commitAsync();
        return { before, moved, restored: take(), canUndo };
      });
      assert.equal(result.canUndo, true);
      assert.deepEqual(result.moved.map(([start]) => start.slice(0, 10)), ['2026-08-10', '2026-08-12', '2026-08-17']);
      assert.deepEqual(result.restored, result.before);
      console.log('Undo check', id, JSON.stringify(result));
    }
    if (['resource-view', 'drag-snapping', 'drag-reassign', 'multi-assignment'].includes(id)) {
      const firstEvent = page.locator('.b-sch-event-wrap[data-event-id="f1"]');
      await firstEvent.first().waitFor();
      const snapshot = () => page.evaluate(() => {
        const { eventStore } = window.project;
        return ['f1', 'f2', 'f3'].map(id => eventStore.getById(id)).filter(Boolean).map(event => ({
          start: event.startDate.toISOString(),
          end: event.endDate.toISOString(),
          resources: event.resources.map(resource => resource.id).sort(),
        }));
      });
      const before = await snapshot();
      if (id === 'multi-assignment') {
        assert.equal(await firstEvent.count(), 2);
        assert.deepEqual(before[0].resources, ['r1', 'r2']);
      } else {
        const bar = await firstEvent.boundingBox();
        const target = await page.locator('.b-grid-row[data-id="r2"]').first().boundingBox();
        const dayWidth = await page.evaluate(() => window.scheduler.timeAxisViewModel.tickSize);
        assert.ok(bar && target && dayWidth);
        const x = bar.x + bar.width / 2;
        const y = bar.y + bar.height / 2;
        const toX = id === 'drag-reassign' ? x : x + dayWidth * (id === 'drag-snapping' ? 2 : 1);
        const toY = id === 'drag-reassign' ? target.y + target.height / 2 : y;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(toX, toY, { steps: 10 });
        await page.mouse.up();
        if (id === 'drag-reassign') {
          await page.waitForFunction(() => window.project.eventStore.getById('f1').resources[0]?.id === 'r2');
          const after = await snapshot();
          assert.deepEqual(after[0], { ...before[0], resources: ['r2'] });
        } else {
          const expected = id === 'resource-view' ? ['2026-08-04', '2026-08-06', '2026-08-11'] : [
            '2026-08-10', '2026-08-12',
          ];
          await page.waitForFunction(expected => {
            const ids = ['f1', 'f2', 'f3'];
            return expected.every((date, index) =>
              window.project.eventStore.getById(ids[index]).startDate.toISOString().startsWith(date),
            );
          }, expected);
          if (id === 'drag-snapping') assert.equal((await snapshot())[0].end, '2026-08-11T17:00:00.000Z');
        }
      }
      console.log('Timeline check', id, JSON.stringify({ before, after: await snapshot() }));
    }
    if (!['resource-calendar', 'dependency-lag', 'manual-pinned', 'effort-driven', 'cycle-detection'].includes(id)) continue;

    const result = await page.evaluate(async (scenario) => {
      const project = window.project;
      const event = project.eventStore.getById('f1');
      function dates() {
        return Object.fromEntries(['f1', 'f2', 'f3'].filter(id => project.eventStore.getById(id)).map(id => {
          const record = project.eventStore.getById(id);
          return [id, {
            title: record.name,
            start: record.startDate.toISOString(),
            end: record.endDate.toISOString(),
            effort: record.effort,
            units: record.assignments.map(assignment => assignment.units),
          }];
        }));
      }
      const before = dates();
      if (scenario === 'dependency-lag') await event.setStartDate(new Date('2026-08-06T09:00:00Z'));
      if (scenario === 'manual-pinned') await event.setStartDate(new Date('2026-08-10T09:00:00Z'));
      if (scenario === 'effort-driven') await event.assign(project.resourceStore.getById('r2'));
      if (scenario === 'cycle-detection') return { valid: await project.dependencyStore.isValidDependency('f2', 'f1', 2) };
      await project.commitAsync();
      return { before, after: dates() };
    }, id);

    if (id === 'resource-calendar') {
      assert.equal(result.before.f1.start, '2026-08-04T09:00:00.000Z');
      assert.equal(result.before.f1.end, '2026-08-06T17:00:00.000Z');
    }
    if (id === 'dependency-lag') {
      assert.equal(result.before.f2.start, '2026-08-11T09:00:00.000Z');
      assert.equal(result.after.f2.start, '2026-08-10T09:00:00.000Z');
    }
    if (id === 'cycle-detection') assert.equal(result.valid, false);
    if (id === 'effort-driven') {
      assert.equal(result.after.f1.effort, 32);
      assert.equal(result.after.f1.start, result.before.f1.start);
      assert.equal(result.after.f1.end, result.before.f1.end);
      assert.deepEqual(result.after.f1.units, [50, 50]);
    }
    if (id === 'manual-pinned') {
      assert.equal(result.after.f2.start, '2026-08-13T09:00:00.000Z');
      assert.equal(result.after.f3.start, result.before.f3.start);
      assert.equal(result.after.f3.end, result.before.f3.end);
    }
    console.log('Engine check', id, JSON.stringify(result));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
