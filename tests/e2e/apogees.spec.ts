import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const SAMPLE_APSIDES = [
	{
		id: 1,
		body_name: 'Mars',
		type: 1, // apsis type 1 = maximum (apogee)
		time: '2020-07-30T10:15:00Z',
	},
	{
		id: 2,
		body_name: 'Mars',
		type: 0, // apsis type 0 = minimum (perihelion)
		time: '2020-08-03T04:20:00Z',
	},
	{
		id: 3,
		body_name: 'Earth',
		type: 1,
		time: '2020-07-04T11:35:00Z',
	},
];

test.describe('UC-10: Looking up the apogees of planets (ApsiididTable)', () => {
	test('renders planet rows and maximum/minimum dates from /wp-json/eas/v1/apsides', async ({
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

		const table = page.locator(SELECTORS.apsiidid.table);
		await expect(table).toBeVisible();

		const rows = page.locator(SELECTORS.apsiidid.rows);
		await expect(rows).toHaveCount(8);

		const marsRow = rows.filter({ hasText: 'Marss' });
		await expect(marsRow).toContainText('30.07.2020');
		await expect(marsRow).toContainText('03.08.2020');

		const venusRow = rows.filter({ hasText: 'Veenus' });
		await expect(venusRow.locator(SELECTORS.apsiidid.dateFields)).toHaveText(['-', '-']);
	});

	test('updates query parameters when year inputs, step buttons, or timezone change', async ({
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

		await page.locator(SELECTORS.apsiidid.startYearInput).fill('2005');
		await page.locator(SELECTORS.apsiidid.endYearInput).fill('2015');
		await page.locator(SELECTORS.apsiidid.forward1Btn).click();
		await page.locator(SELECTORS.apsiidid.tzSelect).selectOption('utc');

		await expect
			.poll(() => requestedUrls.at(-1) ?? '')
			.toContain('start_year=2006&end_year=2016&timezone=UTC');
	});

	test('displays an error alert when the apsides API request fails', async ({ page }) => {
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
	});

	test('fetches and renders real apsides data from LocalWP database', async ({ page }) => {
		await page.goto(ROUTES.ephemerisPage);

		const table = page.locator(SELECTORS.apsiidid.table);
		await expect(table).toBeVisible();

		// Default initialStartYear=2000, initialEndYear=2020
		await expect(page.locator(SELECTORS.apsiidid.rows)).toHaveCount(8);

		const allDates = await page.locator(SELECTORS.apsiidid.dateFields).allTextContents();
		const nonEmptyDates = allDates.map((t) => t.trim()).filter((t) => t !== '-');
		expect(nonEmptyDates.length).toBeGreaterThan(0);
		for (const d of nonEmptyDates) {
			expect(d).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
		}

		const allTimes = await page.locator(SELECTORS.apsiidid.timeFields).allTextContents();
		for (const t of allTimes.map((s) => s.trim()).filter(Boolean)) {
			expect(t).toMatch(/^\d{2}:\d{2}$/);
		}
	});

	test('queries real LocalWP database for a known year and timezone', async ({ page }) => {
		await page.goto(ROUTES.ephemerisPage);

		await page.locator(SELECTORS.apsiidid.startYearInput).fill('2020');
		await page.locator(SELECTORS.apsiidid.endYearInput).fill('2020');
		await page.locator(SELECTORS.apsiidid.tzSelect).selectOption('utc');

		const table = page.locator(SELECTORS.apsiidid.table);
		await expect(table).toBeVisible();
		await expect(page.locator(SELECTORS.apsiidid.rows)).toHaveCount(8);

		await expect(table).toContainText(/2020/);
		await expect(page.locator(SELECTORS.apsiidid.errorAlert)).toHaveCount(0);
	});
});
