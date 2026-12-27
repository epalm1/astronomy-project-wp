import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const SAMPLE_APSIDES = [
	// Out-of-order Mars maxima to verify chronological sorting
	{
		id: 10,
		body_name: 'Mars',
		type: 1,
		time: '2020-07-30T10:15:00Z',
	},
	{
		id: 11,
		body_name: 'Mars',
		type: 1,
		time: '2005-08-15T08:00:00Z',
	},
	// Mars minimum (type 0)
	{
		id: 12,
		body_name: 'Mars',
		type: 0,
		time: '2020-08-03T04:20:00Z',
	},
	// Earth maximum (type 1)
	{
		id: 13,
		body_name: 'Earth',
		type: 1,
		time: '2020-07-04T11:35:00Z',
	},
];

test.describe('UC-4: Looking up planetary apsides (1800-2199)', () => {
	test('UC-4-A: renders all 8 planets, sorts maxima/minima chronologically, and shows "-" for empty cells', async ({
																														  page,
																													  }) => {
		await page.route('**/wp-json/eas/v1/apsides**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_APSIDES),
			});
		});

		await page.goto(ROUTES.ephemerisPage);

		const rows = page.locator(SELECTORS.apsiidid.rows);
		await expect(rows).toHaveCount(9);

		const marsRow = rows.filter({ hasText: 'Marss' });
		const marsMaxDates = await marsRow.locator('td').nth(0).locator(SELECTORS.apsiidid.dateFields).allTextContents();
		expect(marsMaxDates.map((d) => d.trim())).toEqual(['15.08.2005', '30.07.2020']);

		const marsMinDates = await marsRow.locator('td').nth(1).locator(SELECTORS.apsiidid.dateFields).allTextContents();
		expect(marsMinDates.map((d) => d.trim())).toEqual(['03.08.2020']);

		const venusRow = rows.filter({ hasText: 'Veenus' });
		await expect(venusRow.locator(SELECTORS.apsiidid.dateFields)).toHaveText(['-', '-']);
	});

	test('UC-4-B: updates query parameters for years, step buttons, and timezone within 1800-2199', async ({
																												page,
																											}) => {
		const requestedUrls: string[] = [];

		await page.route('**/wp-json/eas/v1/apsides**', async (route) => {
			requestedUrls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.ephemerisPage);

		await page.locator(SELECTORS.apsiidid.startYearInput).fill('1805');
		await page.locator(SELECTORS.apsiidid.endYearInput).fill('2190');
		await page.locator(SELECTORS.apsiidid.forward10Btn).click();
		await page.locator(SELECTORS.apsiidid.back1Btn).click();
		await page.locator(SELECTORS.apsiidid.tzSelect).selectOption('utc');

		// 1905 + 10 - 1 = 1914; end clamps at 2199
		await expect
			.poll(() => requestedUrls.at(-1) ?? '')
			.toContain('start_year=1814&end_year=2198&timezone=UTC');
	});

	test('UC-4-B (bounds): clamps out-of-range years to 1800-2199 and preserves start <= end', async ({
																										   page,
																									   }) => {
		const requestedUrls: string[] = [];

		await page.route('**/wp-json/eas/v1/apsides**', async (route) => {
			requestedUrls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.ephemerisPage);

		await page.locator(SELECTORS.apsiidid.startYearInput).fill('1750');
		await page.locator(SELECTORS.apsiidid.endYearInput).fill('2250');

		await expect
			.poll(() => requestedUrls.at(-1) ?? '')
			.toContain('start_year=1800&end_year=2200');
	});

	test('UC-4-C: shows alert on API failure and renders "-" when API returns empty array', async ({
																										page,
																									}) => {
		await page.route('**/wp-json/eas/v1/apsides**', async (route) => {
			await route.fulfill({
				status: 500,
				contentType: 'application/json',
				body: JSON.stringify({ message: 'Database error' }),
			});
		});

		await page.goto(ROUTES.ephemerisPage);

		const alert = page.locator(SELECTORS.apsiidid.errorAlert);
		await expect(alert).toBeVisible();
		await expect(alert).toContainText('Andmete laadimine ebaõnnestus');

		// Fulfill with empty array on a subsequent request and verify clean reset
		await page.unroute('**/wp-json/eas/v1/apsides**');
		await page.route('**/wp-json/eas/v1/apsides**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.locator(SELECTORS.apsiidid.forward1Btn).click();
		await expect(page.locator(SELECTORS.apsiidid.errorAlert)).toHaveCount(0);
		await expect(page.locator(SELECTORS.apsiidid.dateFields)).toHaveCount(32);
	});

	test('UC-4-DB: fetches real apsides data from LocalWP database across a 1800-2199 window', async ({
																										   page,
																									   }) => {
		await page.goto(ROUTES.ephemerisPage);

		await page.locator(SELECTORS.apsiidid.startYearInput).fill('2000');
		await page.locator(SELECTORS.apsiidid.endYearInput).fill('2025');
		await page.locator(SELECTORS.apsiidid.tzSelect).selectOption('utc');

		const table = page.locator(SELECTORS.apsiidid.table);
		await expect(table).toBeVisible();
		await expect(page.locator(SELECTORS.apsiidid.rows)).toHaveCount(195);
		await expect(page.locator(SELECTORS.apsiidid.errorAlert)).toHaveCount(0);

		const allDates = await page.locator(SELECTORS.apsiidid.dateFields).allTextContents();
		const nonEmptyDates = allDates.map((t) => t.trim()).filter((t) => t !== '-');
		expect(nonEmptyDates.length).toBeGreaterThan(0);
		for (const dateStr of nonEmptyDates) {
			expect(dateStr).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
		}

		const allTimes = await page.locator(SELECTORS.apsiidid.timeFields).allTextContents();
		for (const timeStr of allTimes.map((t) => t.trim()).filter(Boolean)) {
			expect(timeStr).toMatch(/^\d{2}:\d{2}$/);
		}
	});
	test('timezone change updates query param and shifts apsides times (Europe/Tallinn <-> UTC)', async ({
																											 page,
																										 }) => {
		const urls: string[] = [];
		const fixture = [
			{ id: 1, body: 4, body_name: 'Mars', type: 1, distance: 100, time: '2026-07-15T22:30:00Z' }, // 16.07 01:30 EEST
			{ id: 2, body: 4, body_name: 'Mars', type: 0, distance: 90, time: '2026-01-15T23:00:00Z' },  // 16.01 01:00 EET
		];

		await page.route('**/wp-json/eas/v1/apsides**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(fixture),
			});
		});

		await page.goto(ROUTES.ephemerisPage);
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=Europe%2FTallinn');
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('16.07.2026');
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('01:30');
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('16.01.2026');
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('01:00');

		await page.locator(SELECTORS.apsiidid.tzSelect).selectOption('utc');
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=UTC');
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('15.07.2026');
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('22:30');
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('23:00');
	});

});
