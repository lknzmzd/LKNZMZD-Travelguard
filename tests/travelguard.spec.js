const { test, expect } = require('@playwright/test');

const KEY = 'lknzmzd.travelguard.v1';
async function createTrip(page, name = 'Berlin weekend') {
  await page.getByRole('button', { name: '+ New trip' }).click();
  const dialog = page.locator('#modal');
  await dialog.locator('[name="name"]').fill(name);
  await dialog.locator('[name="destination"]').fill('Berlin, Germany');
  await dialog.locator('[name="start"]').fill('2027-03-10');
  await dialog.locator('[name="end"]').fill('2027-03-14');
  await dialog.locator('[name="budget"]').fill('500');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).not.toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(key => localStorage.removeItem(key), KEY);
  await page.reload();
});

test('creates a trip and retains it after reload', async ({ page }) => {
  await createTrip(page);
  await expect(page.locator('#subtitle')).toContainText('Berlin, Germany');
  await page.reload();
  await expect(page.locator('#trip-select')).toHaveValue(/.+/);
  await expect(page.locator('#subtitle')).toContainText('Berlin, Germany');
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
  expect(stored.trips).toHaveLength(1);
  expect(stored.trips[0].budget).toBe(500);
});

test('rejects end date before start date', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '+ New trip' }).click();
  const dialog = page.locator('#modal');
  await dialog.locator('[name="name"]').fill('Bad dates');
  await dialog.locator('[name="destination"]').fill('Paris');
  await dialog.locator('[name="start"]').fill('2027-03-14');
  await dialog.locator('[name="end"]').fill('2027-03-10');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), KEY)).toBeNull();
});

test('tracks packing completion and expenses', async ({ page }) => {
  await createTrip(page);
  await page.locator('[data-page="packing"]').click();
  await page.locator('[data-action="add"][data-type="packing"]').click();
  await page.locator('#modal [name="title"]').fill('Passport checklist');
  await page.locator('#modal button[type="submit"]').click();
  await page.locator('[data-action="toggle"]').check();
  await page.locator('[data-page="expenses"]').click();
  await page.locator('[data-action="add"][data-type="expenses"]').click();
  await page.locator('#modal [name="title"]').fill('Train');
  await page.locator('#modal [name="amount"]').fill('65');
  await page.locator('#modal [name="date"]').fill('2027-03-10');
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.getByText('Spending by category')).toBeVisible();
  await expect(page.getByText('€65.00').first()).toBeVisible();
  await page.reload();
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
  expect(stored.packing[0].done).toBe(true);
  expect(stored.expenses[0].amount).toBe(65);
});

test('groups itinerary by day and flags out-of-range activities', async ({ page }) => {
  await createTrip(page);
  await page.locator('#navigation [data-page="itinerary"]').click();
  await page.locator('[data-action="add"][data-type="itinerary"]').click();
  await page.locator('#modal [name="title"]').fill('Museum');
  await page.locator('#modal [name="date"]').fill('2027-03-20');
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.getByText('Day-by-day itinerary')).toBeVisible();
  await expect(page.getByText('Museum')).toBeVisible();
  await expect(page.getByText(/outside the trip dates/)).toBeVisible();
});

test('rejects malformed imported backup without losing current trip', async ({ page }) => {
  await createTrip(page);
  page.on('dialog', dialog => dialog.accept());
  const malformed = {
    version: 1, active: 'trip-1',
    trips: [{ id: 'trip-1', name: 'Imported', destination: 'Rome', start: '2027-01-01', end: '2027-01-02', budget: 50, currency: 'EUR', status: 'Planning' }],
    itinerary: [{ id: 'activity-1', tripId: 'missing-trip', title: 'Orphan', date: '2027-01-01' }],
    bookings: [], packing: [], expenses: [], documents: []
  };
  await page.locator('#import-file').setInputFiles({
    name: 'invalid.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(malformed))
  });
  await expect(page.locator('#subtitle')).toContainText('Berlin, Germany');
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
  expect(stored.trips[0].name).toBe('Berlin weekend');
});

test('app shell is cached for offline reload after service worker activation', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || isMobile, 'Service worker offline check runs in desktop Chromium');
  // Service workers require secure contexts; localhost is a secure context.
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
  });
  await expect.poll(async () => page.evaluate(async () => !!(await caches.match('./index.html')))).toBe(true);
  await page.context().setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  } finally {
    await page.context().setOffline(false);
  }
});

test('imports a valid backup and preserves it after reload', async ({ page }) => {
  const validBackup = {
    version: 1, active: 'trip-1',
    trips: [{ id: 'trip-1', name: 'Rome holiday', destination: 'Rome', start: '2027-05-01', end: '2027-05-07', budget: 750, currency: 'EUR', status: 'Planning' }],
    itinerary: [{ id: 'activity-1', tripId: 'trip-1', title: 'Colosseum', date: '2027-05-03', time: '10:00', location: 'Rome', notes: '' }],
    bookings: [], packing: [], expenses: [], documents: []
  };
  page.on('dialog', dialog => dialog.accept());
  await page.locator('#import-file').setInputFiles({
    name: 'valid.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(validBackup))
  });
  await expect(page.locator('#subtitle')).toContainText('Rome');
  await page.reload();
  await expect(page.locator('#subtitle')).toContainText('Rome');
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
  expect(stored.itinerary[0].title).toBe('Colosseum');
});

test('exports and restores a complete backup without losing linked records', async ({ page }) => {
  await createTrip(page, 'Export trip');
  await page.locator('#navigation [data-page="itinerary"]').click();
  await page.locator('[data-action="add"][data-type="itinerary"]').click();
  await page.locator('#modal [name="title"]').fill('Walking tour');
  await page.locator('#modal [name="date"]').fill('2027-03-11');
  await page.locator('#modal button[type="submit"]').click();

  const downloadPromise = page.waitForEvent('download');
  await page.locator('[data-action="export"]').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^travelguard-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const chunks = [];
  const stream = await download.createReadStream();
  for await (const chunk of stream) chunks.push(chunk);
  const backup = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  expect(backup.trips[0].name).toBe('Export trip');
  expect(backup.itinerary[0].title).toBe('Walking tour');

  await page.evaluate(key => localStorage.removeItem(key), KEY);
  await page.reload();
  await expect(page.locator('#trip-select')).toHaveValue('');
  page.on('dialog', dialog => dialog.accept());
  await page.locator('#import-file').setInputFiles({
    name: 'travelguard-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator('#subtitle')).toContainText('Berlin, Germany');
  await page.locator('#navigation [data-page="itinerary"]').click();
  await expect(page.getByText('Walking tour')).toBeVisible();
  const restored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
  expect(restored).toEqual(backup);
});

test('zero-cost expense categories never render NaN percentages', async ({ page }) => {
  await createTrip(page);
  await page.locator('#navigation [data-page="expenses"]').click();
  await page.locator('[data-action="add"][data-type="expenses"]').click();
  await page.locator('#modal [name="title"]').fill('Free museum');
  await page.locator('#modal [name="amount"]').fill('0');
  await page.locator('#modal [name="date"]').fill('2027-03-10');
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.locator('[role="meter"]').first()).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('[role="meter"] > div').first()).toHaveAttribute('style', /width:\s*0%/);
});

test('detects simultaneous itinerary activities and clears warning after time change', async ({ page }) => {
  await createTrip(page);
  await page.locator('#navigation [data-page="itinerary"]').click();
  for (const title of ['Museum', 'Train departure']) {
    await page.locator('[data-action="add"][data-type="itinerary"]').click();
    await page.locator('#modal [name="title"]').fill(title);
    await page.locator('#modal [name="date"]').fill('2027-03-11');
    await page.locator('#modal [name="time"]').fill('10:30');
    await page.locator('#modal button[type="submit"]').click();
  }
  await expect(page.getByText('Schedule conflicts (1)')).toBeVisible();
  await expect(page.getByText(/Museum, Train departure/)).toBeVisible();
  const entry = page.locator('.item').filter({ hasText: 'Train departure' });
  await entry.locator('[data-action="edit"]').click();
  await page.locator('#modal [name="time"]').fill('12:00');
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.getByText('Schedule conflicts (1)')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Schedule conflicts (1)')).toHaveCount(0);
});
