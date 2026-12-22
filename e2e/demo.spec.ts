import { expect, test, type Frame, type Page } from '@playwright/test';

const MIN = 60_000;

async function open(page: Page, url = '/') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  for (const room of ['habitat', 'earth']) {
    await expect(page.frameLocator(`#${room} iframe`).locator('.gl-plot').first()).toBeVisible({
      timeout: 30_000
    });
  }
  return errors;
}

const frame = (page: Page, room: string): Frame =>
  page.frames().find((f) => f.url().includes(`room=${room}`))!;

/** What Open MCT in this room can load right now for one sensor, and the mission time there. */
const readings = (page: Page, room: string, nodeId: string) =>
  frame(page, room).evaluate(async (key) => {
    const { openmct } = window as unknown as { openmct: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
    const sensor = await openmct.objects.get({ namespace: 'dmars', key });
    const now = openmct.time.getClock().currentValue();
    const data = await openmct.telemetry.request(sensor, { start: now - 6 * 3_600_000, end: now });
    return { now, times: data.map((d: { utc: number }) => d.utc) as number[] };
  }, nodeId);

const ECO2_HABITAT_1 = 'ad702d2d-a134-407b-9cf7-270151ee177e';
const ECO2_PEAK = 1634482365014;

test('Earth sees the event ten minutes after the habitat', async ({ page }) => {
  const errors = await open(page);
  const habitat = page.locator('#habitat .status');
  const earth = page.locator('#earth .status');

  await expect(habitat).toContainText('arrived', { timeout: 30_000 });
  await page.locator('#play').click();
  await expect(earth).toContainText(/in \d+ min/);
  expect((await readings(page, 'habitat', ECO2_HABITAT_1)).times).toContain(ECO2_PEAK);
  const early = await readings(page, 'earth', ECO2_HABITAT_1);
  expect(early.times).not.toContain(ECO2_PEAK);
  expect(early.now - early.times.at(-1)!).toBeGreaterThanOrEqual(10 * MIN);

  await page.locator('#play').click();
  await expect(earth).toContainText('arrived', { timeout: 20_000 });
  expect((await readings(page, 'earth', ECO2_HABITAT_1)).times).toContain(ECO2_PEAK);
  expect(errors).toEqual([]);
});

test('jumping moves both rooms, forwards and backwards', async ({ page }) => {
  await open(page);
  await page.locator('#play').click();
  for (const event of ['airlock-heat', 'eco2-peak']) {
    await page.locator(`#events [data-id="${event}"]`).click();
    const shown = new Date((await page.locator('#now').innerText()).replace(' UTC', 'Z')).getTime();
    for (const room of ['habitat', 'earth']) {
      await expect
        .poll(async () => Math.abs((await readings(page, room, ECO2_HABITAT_1)).now - shown))
        .toBeLessThan(MIN);
    }
  }
});

test('choosing a measurement changes the plot in both rooms', async ({ page }) => {
  await open(page);
  await page.locator('#measurements').getByText('Humidity').click();
  for (const room of ['habitat', 'earth']) {
    await expect(
      page.frameLocator(`#${room} iframe`).locator('.gl-plot-y-label').first()
    ).toContainText('Humidity');
    await expect(page.locator(`#${room} .readings`)).toContainText('%');
  }
});

test('the full view opens at the moment shown', async ({ page, context }) => {
  await open(page);
  await page.locator('#events [data-id="airlock-heat"]').click();
  await page.locator('#play').click();
  const shown = new Date((await page.locator('#now').innerText()).replace(' UTC', 'Z')).getTime();
  const opened = context.waitForEvent('page');
  await page.locator('#earth .heading a').click();
  const time = Number(new URL((await opened).url()).searchParams.get('time'));
  expect(Math.abs(time - shown)).toBeLessThan(2 * MIN);
});

test('the 2019 power data is a mission of its own', async ({ page }) => {
  const errors = await open(page);
  await page.locator('#mission').selectOption('power-2019');
  await expect(page.locator('#now')).toContainText('2019-03');
  await expect(page.locator('#measurements [aria-pressed="true"]')).toHaveText('Battery level');
  await expect(
    page.frameLocator('#habitat iframe').locator('.gl-plot-y-label').first()
  ).toContainText('Battery level', { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('a room also works at its own address', async ({ page }) => {
  await page.goto('/room.html?room=earth');
  await expect(page.getByText('AMADEE-20, Mission Support (Earth)').first()).toBeVisible({
    timeout: 30_000
  });
  await expect(page.locator('.gl-plot').first()).toBeVisible({ timeout: 30_000 });
});
