import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const SAMPLE_OPPOSITIONS = [
	{
		id: 101,
		body: 4,
		body_name: 'Mars',
		time_UTC: '2025-01-16T04:30:00.000Z',
		phase_angle: 2.592293,
		magnitude: -1.379296,
	},
	{
		id: 102,
		body: 4,
		body_name: 'Mars',
		time_UTC: '2020-10-14T02:21:00.000Z',
		phase_angle: 2.111178,
		magnitude: -2.618334,
	},
	{
		id: 103,
		body: 6,
		body_name: 'Saturn',
		time_UTC: '2024-09-08T07:19:00.000Z',
		phase_angle: 0.228488,
		magnitude: 0.45897,
	},
];

test.describe('UC-5: Viewing planetary oppositions', () => {
	test('UC-5-01: renders all 5 outer planets, sorts events chronologically, and formats values', async ({
																											  page,
																										  }) => {
		await page.route('**/wp-json/eas/v1/oppositions**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_OPPOSITIONS),
			});
		});

		await page.goto(ROUTES.oppositionsPage);

		const rows = page.locator(SELECTORS.vastasseisud.rows);
		await expect(rows).toHaveCount(5);

		const marsRow = rows.filter({ hasText: 'Marss' });
		const marsDates = await marsRow
			.locator('td')
			.nth(0)
			.locator(SELECTORS.vastasseisud.dateFields)
			.allTextContents();
		expect(marsDates.map((d) => d.trim())).toEqual(['14.10.2020', '16.01.2025']);

		await expect(marsRow.locator('td').nth(1)).toContainText('2,1');
		await expect(marsRow.locator('td').nth(1)).toContainText('2,6');

		for (const planetName of ['Jupiter', 'Uraan', 'Neptuun']) {
			const row = rows.filter({ hasText: planetName });
			await expect(row.locator('td').nth(0)).toHaveText('-');
			await expect(row.locator('td').nth(1)).toHaveText('-');
			await expect(row.locator('td').nth(2)).toHaveText('-');
		}
	});

	test('updates query params for years, span-preserving step buttons, and timezone', async ({
																								  page,
																							  }) => {
		const requestedUrls: string[] = [];

		await page.route('**/wp-json/eas/v1/oppositions**', async (route) => {
			requestedUrls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.oppositionsPage);

		await page.locator(SELECTORS.vastasseisud.startYearInput).fill('2020');
		await page.locator(SELECTORS.vastasseisud.endYearInput).fill('2026');
		await page.locator(SELECTORS.vastasseisud.forward10Btn).click();
		await page.locator(SELECTORS.vastasseisud.back1Btn).click();
		await page.locator(SELECTORS.vastasseisud.tzSelect).selectOption('utc');

		await expect
			.poll(() => requestedUrls.at(-1) ?? '')
			.toContain('start_year=2029&end_year=2035&timezone=UTC');
	});

	test('UC-5-02: clamps out-of-range years to current component bounds (1800-2199)', async ({
																								  page,
																							  }) => {
		const requestedUrls: string[] = [];

		await page.route('**/wp-json/eas/v1/oppositions**', async (route) => {
			requestedUrls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.oppositionsPage);

		await page.locator(SELECTORS.vastasseisud.startYearInput).fill('1700');
		await page.locator(SELECTORS.vastasseisud.endYearInput).fill('2250');

		await expect
			.poll(() => requestedUrls.at(-1) ?? '')
			.toContain('start_year=1900&end_year=2199');
	});

	test('shows alert on API failure and clears alert on subsequent 200 empty response', async ({
																									page,
																								}) => {
		await page.route('**/wp-json/eas/v1/oppositions**', async (route) => {
			await route.fulfill({
				status: 500,
				contentType: 'application/json',
				body: JSON.stringify({ message: 'Unable to retrieve opposition data.' }),
			});
		});

		await page.goto(ROUTES.oppositionsPage);

		const alert = page.locator(SELECTORS.vastasseisud.errorAlert);
		await expect(alert).toBeVisible();
		await expect(alert).toContainText('Andmete laadimine ebaõnnestus: API request failed (500)');

		await page.unroute('**/wp-json/eas/v1/oppositions**');
		await page.route('**/wp-json/eas/v1/oppositions**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.locator(SELECTORS.vastasseisud.forward1Btn).click();
		await expect(page.locator(SELECTORS.vastasseisud.errorAlert)).toHaveCount(0);
		await expect(page.locator(SELECTORS.vastasseisud.rows)).toHaveCount(5);
	});

	// TODO: Unskip once VastasseisudTable adds an outer-planet filter control.
	// Planned assertions: select a single outer planet (e.g., Saturn), verify filtered rows
	// match only that body, and confirm resetting restores all 5 outer planets.
	test.skip('TODO: filters oppositions table by selected outer planet', async ({ page }) => {
		await page.goto(ROUTES.oppositionsPage);
		await expect(page.locator(SELECTORS.vastasseisud.table)).toBeVisible();
	});

	test('UC-5-DB: fetches real oppositions from LocalWP database using default range', async ({
																								   page,
																							   }) => {
		await page.goto(ROUTES.oppositionsPage);

		await page.locator(SELECTORS.vastasseisud.tzSelect).selectOption('utc');

		await expect(page.locator(SELECTORS.vastasseisud.table)).toBeVisible();
		await expect(page.locator(SELECTORS.vastasseisud.rows)).toHaveCount(5);
		await expect(page.locator(SELECTORS.vastasseisud.errorAlert)).toHaveCount(0);

		const timeCells = page.locator(`${SELECTORS.vastasseisud.rows} td:nth-of-type(1)`);
		const dates = await timeCells
			.locator(SELECTORS.vastasseisud.dateFields)
			.allTextContents();
		const nonEmptyDates = dates.map((d) => d.trim()).filter((d) => d && d !== '-');
		for (const d of nonEmptyDates) {
			expect(d).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
		}
	});
	test('regression: never sends an inverted year range (start_year > end_year) to /wp-json/eas/v1/oppositions', async ({
																															 page,
																														 }) => {
		const requestedRanges: Array<{ start: number; end: number; url: string }> = [];

		await page.route('**/wp-json/eas/v1/oppositions**', async (route) => {
			const url = new URL(route.request().url());
			const start = Number(url.searchParams.get('start_year'));
			const end = Number(url.searchParams.get('end_year'));
			requestedRanges.push({ start, end, url: route.request().url() });

			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.oppositionsPage);

		// Attempt to push startYear above endYear and endYear below startYear
		await page.locator(SELECTORS.vastasseisud.startYearInput).fill('2090');
		await page.locator(SELECTORS.vastasseisud.endYearInput).fill('1950');

		await expect.poll(() => requestedRanges.length).toBeGreaterThan(0);

		for (const req of requestedRanges) {
			expect(req.start, `Inverted range in ${req.url}`).toBeLessThanOrEqual(req.end);
		}
	});
	test('timezone change updates query param and shifts opposition times (Europe/Tallinn <-> UTC)', async ({
																												page,
																											}) => {
		const urls: string[] = [];
		const fixture = [
			{
				id: 1,
				body: 6,
				body_name: 'Saturn',
				time_UTC: '2026-09-08T22:10:00.000Z', // 09.09 01:10 EEST
				phase_angle: 0.2,
				magnitude: 0.4,
			},
		];

		await page.route('**/wp-json/eas/v1/oppositions**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(fixture),
			});
		});

		await page.goto(ROUTES.oppositionsPage);
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=Europe%2FTallinn');
		await expect(page.locator(SELECTORS.vastasseisud.table)).toContainText('09.09.2026');
		await expect(page.locator(SELECTORS.vastasseisud.table)).toContainText('01:10');

		await page.locator(SELECTORS.vastasseisud.tzSelect).selectOption('utc');
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=UTC');
		await expect(page.locator(SELECTORS.vastasseisud.table)).toContainText('08.09.2026');
		await expect(page.locator(SELECTORS.vastasseisud.table)).toContainText('22:10');
	});


});
