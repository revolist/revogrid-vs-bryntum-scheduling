import { expect, test, type Locator, type Page } from '@playwright/test';

const benchmark = (page: Page) => page.locator('#bryntum-surface');
const bar = (page: Page, id: string) => benchmark(page).locator(`.b-sch-event-wrap[data-event-id="${id}"]`);
const row = (page: Page, id: string) => benchmark(page).locator(`.b-grid-row[data-id="${id}"]`).first();

async function box(locator: Locator) {
  await locator.waitFor({ state: 'visible' });
  const result = await locator.boundingBox();
  if (!result) throw new Error('Expected a visible timeline element');
  return result;
}

async function drag(page: Page, x: number, y: number, toX: number, toY: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(toX, toY, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('.b-drag-helper-active, .b-drag-final-transition')).toHaveCount(0);
}

async function open(page: Page) {
  await page.goto('./');
  await benchmark(page).scrollIntoViewIfNeeded();
  await expect(bar(page, 'hotfix-deploy')).toBeVisible();
  await bar(page, 'hotfix-deploy').scrollIntoViewIfNeeded();
}

test.use({ viewport: { width: 1440, height: 980 } });

test('Bryntum renders the same timeline, overlap and multi-assignment', async ({ page }) => {
  const unexpected: string[] = [];
  page.on('pageerror', (error) => unexpected.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) unexpected.push(message.text());
  });
  await open(page);
  await expect(benchmark(page).getByText(/Scheduler Enterprise 8\.0\.3/)).toBeVisible();
  await expect(benchmark(page).getByText('Unavailable', { exact: true })).toBeVisible();
  await expect(benchmark(page).getByText('Weekend', { exact: true })).toBeVisible();
  await expect(bar(page, 'payment-gateway')).toHaveClass(/b-color-orange/);
  await expect(bar(page, 'hotfix-deploy')).toHaveClass(/b-color-orange/);
  await expect(bar(page, 'release-notes')).toHaveCount(2);
  await expect(bar(page, 'release-notes').and(benchmark(page).locator('[data-resource-id="sam"]'))).toBeVisible();
  await expect(bar(page, 'release-notes').and(benchmark(page).locator('[data-resource-id="lisa"]'))).toBeVisible();
  expect(unexpected).toEqual([]);
});

test('Bryntum drag reassigns without changing time', async ({ page }) => {
  await open(page);
  const event = bar(page, 'hotfix-deploy');
  const start = await box(event);
  const nina = await box(row(page, 'nina'));
  await drag(page, start.x + start.width / 2, start.y + start.height / 2,
    start.x + start.width / 2, nina.y + nina.height / 2);
  await expect(event).toHaveAttribute('data-resource-id', 'nina');
  await expect(event).toHaveAttribute('aria-label', /Aug 5.*for 1 day/);
});

test('Bryntum blocks a move into unavailable time without changing the saved booking', async ({ page }) => {
  await open(page);
  const event = bar(page, 'design-handoff');
  const start = await box(event);
  const day = start.width / 2;
  const x = start.x + day / 2;
  const y = start.y + start.height / 2;
  await drag(page, x, y, x + day * 3, y);
  await expect(event).toHaveAttribute('aria-label', /Aug 3.*for 2 days/);
  await expect(event).toHaveAttribute('data-resource-id', 'nina');
  expect(Math.abs((await box(event)).x - start.x)).toBeLessThan(3);
});

test('Bryntum resize accepts the exclusive boundary but rejects overlap with the blocked day', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page);
  const event = bar(page, 'design-handoff');
  const start = await box(event);
  const day = start.width / 2;
  async function resizeRight(by: number) {
    const current = await box(event);
    const x = current.x + current.width - 3;
    const y = current.y + current.height / 2;
    await drag(page, x, y, x + by, y);
  }
  await resizeRight(day * 2);
  await expect(event).toHaveAttribute('aria-label', /Aug 3.*for 4 days/);
  await resizeRight(day);
  await expect(event).toHaveAttribute('aria-label', /Aug 3.*for 4 days/);
  expect(errors).toEqual([]);
});

test('Bryntum drag creates a booking, keyboard opens the editor, and delete removes it', async ({ page }) => {
  await open(page);
  const gateway = await box(bar(page, 'payment-gateway'));
  const hotfix = await box(bar(page, 'hotfix-deploy'));
  const lisa = await box(row(page, 'lisa'));
  const start = gateway.x + hotfix.width / 4;
  const y = lisa.y + lisa.height / 2;
  await drag(page, start, y, start + hotfix.width * .6, y);
  const name = page.getByLabel('Name', { exact: true });
  await expect(name).toBeVisible();
  await name.fill('QA booking');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  const booking = benchmark(page).getByRole('button', { name: /QA booking/ });
  await expect(booking).toBeVisible();
  await expect(booking).toHaveAttribute('data-resource-id', 'lisa');
  await booking.focus();
  await page.keyboard.press('Enter');
  await expect(name).toHaveValue('QA booking');
  await name.fill('QA booking updated');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const updated = benchmark(page).getByRole('button', { name: /QA booking updated/ });
  await updated.dblclick();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(updated).toHaveCount(0);
});

test('Bryntum native recurrence renders the same daily booking throughout the visible week', async ({ page }) => {
  await open(page);
  const gateway = await box(bar(page, 'payment-gateway'));
  const day = (await box(bar(page, 'hotfix-deploy'))).width;
  const lisa = await box(row(page, 'lisa'));
  await drag(page, gateway.x + day / 4, lisa.y + lisa.height / 2,
    gateway.x + day * .85, lisa.y + lisa.height / 2);
  await page.getByLabel('Name', { exact: true }).fill('Daily readiness');
  await page.locator('input[name="recurrenceRule"]').click();
  await page.getByRole('option', { name: 'Daily', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const occurrences = benchmark(page).getByRole('button', { name: /Daily readiness, starts at/ });
  await expect(occurrences).toHaveCount(7);
  await expect(occurrences.first()).toHaveAttribute('aria-label', /Aug 3/);
  await expect(occurrences.last()).toHaveAttribute('aria-label', /Aug 9/);
});
