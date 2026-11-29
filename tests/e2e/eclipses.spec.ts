import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const SAMPLE_ECLIPSES = [
	{
		id: 1,
		type: 0,
		eclipse_type: 'Päikesevarjutus',
		start: '2026-08-12T15:47:00.000Z',
		peak: '2026-08-12T17:47:00.000Z',
		end: '2026-08-12T19:47:00.000Z',
		duration_seconds: 7200, // 2 h 0 min
		observable_in_est: 1,
	},
	{
		id: 2,
		type: 1,
		eclipse_type: 'Kuuvarjutus',
		start: '2026-08-28T02:13:00.000Z',
		peak: '2026-08-28T04:12:00.000Z',
		end: '2026-08-28T06:11:00.000Z',
		duration_seconds: 14280, // 3 h 58 min
		observable_in_est: 0,
	},
];

test.describe('UC-8: Looking up solar and lunar eclipses (VarjutusedTable, 1900-2199)', () => {
	test('UC-8-01: renders eclipse rows, formatted times, duration, and Estonia visibility', async ({
																										page,
																									}) => {
		await page.route('**/wp-json/eas/v1/eclipses**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_ECLIPSES),
			});
		});

		await page.goto(ROUTES.eclipsesPage);

		const table = page.locator(SELECTORS.varjutused.table);
		await expect(table).toBeVisible();

		const rows = page.locator(SELECTORS.varjutused.rows);
		await expect(rows).toHaveCount(2);

		const solarRow = rows.filter({ hasText: 'Päikesevarjutus' });
		await expect(solarRow).toContainText('12.08.2026');
		await expect(solarRow).toContainText('2 h 0 min');
		await expect(solarRow).toContainText('Jah');

		const lunarRow = rows.filter({ hasText: 'Kuuvarjutus' });
		await expect(lunarRow).toContainText('28.08.2026');
		await expect(lunarRow).toContainText('3 h 58 min');
		await expect(lunarRow).toContainText('Ei');
	});

	test('UC-8-02: displays empty state message when no eclipses occur in selected range', async ({
																									  page,
																								  }) => {
		await page.route('**/wp-json/eas/v1/eclipses**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.eclipsesPage);

		const rows = page.locator(SELECTORS.varjutused.rows);
		await expect(rows).toHaveCount(1);
		await expect(rows.first()).toContainText('Valitud ajavahemikus varjutusi ei leitud.');
		await expect(page.locator(SELECTORS.varjutused.errorAlert)).toHaveCount(0);
	});

	test('updates query parameters for years, step buttons, and timezone within 1900-2199', async ({
																									   page,
																								   }) => {
		const requestedUrls: string[] = [];

		await page.route('**/wp-json/eas/v1/eclipses**', async (route) => {
			requestedUrls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.eclipsesPage);

		await page.locator(SELECTORS.varjutused.startYearInput).fill('2020');
		await page.locator(SELECTORS.varjutused.endYearInput).fill('2030');
		await page.locator(SELECTORS.varjutused.forward1Btn).click();
		await page.locator(SELECTORS.varjutused.back10Btn).click();
		await page.locator(SELECTORS.varjutused.tzSelect).selectOption('utc');

		// 2020 + 1 - 10 = 2011; 2030 + 1 - 10 = 2021
		await expect
			.poll(() => requestedUrls.at(-1) ?? '')
			.toContain('start_year=2011&end_year=2021&timezone=UTC');
	});

	test('clamps out-of-range years to 1900-2199', async ({ page }) => {
		const requestedUrls: string[] = [];

		await page.route('**/wp-json/eas/v1/eclipses**', async (route) => {
			requestedUrls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.eclipsesPage);

		await page.locator(SELECTORS.varjutused.startYearInput).fill('1800');
		await page.locator(SELECTORS.varjutused.endYearInput).fill('2250');

		await expect
			.poll(() => requestedUrls.at(-1) ?? '')
			.toContain('start_year=1900&end_year=2199');
	});

	test('displays an error alert when /wp-json/eas/v1/eclipses returns an error', async ({
																							  page,
																						  }) => {
		await page.route('**/wp-json/eas/v1/eclipses**', async (route) => {
			await route.fulfill({
				status: 500,
				contentType: 'application/json',
				body: JSON.stringify({ message: 'Unable to retrieve eclipse data.' }),
			});
		});

		await page.goto(ROUTES.eclipsesPage);

		const alert = page.locator(SELECTORS.varjutused.errorAlert);
		await expect(alert).toBeVisible();
		await expect(alert).toContainText('Andmete laadimine ebaõnnestus');
	});

	test('UC-8-DB: fetches real eclipse data from LocalWP database across a valid 1900-2199 range', async ({
																											   page,
																										   }) => {
		await page.goto(ROUTES.eclipsesPage);

		await page.locator(SELECTORS.varjutused.startYearInput).fill('2020');
		await page.locator(SELECTORS.varjutused.endYearInput).fill('2030');
		await page.locator(SELECTORS.varjutused.tzSelect).selectOption('utc');

		const table = page.locator(SELECTORS.varjutused.table);
		await expect(table).toBeVisible();
		await expect(page.locator(SELECTORS.varjutused.errorAlert)).toHaveCount(0);

		const dates = await page.locator(SELECTORS.varjutused.dateFields).allTextContents();
		const nonEmptyDates = dates.map((d) => d.trim()).filter((d) => d && d !== '-');
		expect(nonEmptyDates.length).toBeGreaterThan(0);
		for (const d of nonEmptyDates) {
			if (!d.endsWith('min')) {
				expect(d).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
			}
		}

		const times = await page.locator(SELECTORS.varjutused.timeFields).allTextContents();
		for (const t of times.map((s) => s.trim()).filter(Boolean)) {
			expect(t).toMatch(/^\d{2}:\d{2}$/);
		}
	});
});
