import { test, expect } from '@playwright/test';

const ROUTE = '/efemeriidid/uldised-efemeriidid/';

const SAMPLE_LOCATIONS = [
	{ id: 16, name: 'Tallinn', latitude: 59.437, longitude: 24.7536, elevation: 35 },
	{ id: 17, name: 'Tartu', latitude: 58.3776, longitude: 26.729, elevation: 60 },
];

const SAMPLE_EPHEMERIS = [
	{
		id: 1,
		time_utc: '2026-04-15T12:00:00Z',
		right_ascension: 22.5,
		declination: -10.2,
		distance_au: 1.003,
		constellation: 'Aquarius',
		azimuth: 182.4,
		altitude: 41.8,
	},
];

test.describe('UC-10: General Ephemeris & Constellations (EphemerisTable)', () => {
	test('TC-UC10-01: loads geocentric ephemeris, translates constellation names, and switches to date mode', async ({
																														 page,
																													 }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/locations**', (route) =>
			route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_LOCATIONS),
			})
		);

		await page.route('**/wp-json/eas/v1/ephemeris**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_EPHEMERIS),
			});
		});

		await page.goto(ROUTE);

		await expect.poll(() => urls.at(-1) ?? '').toContain('mode=month');
		const table = page.locator('.eas-ephemeris__table');
		await expect(table).toContainText('Veevalaja');
		await expect(table).toContainText('Otsetõus (°)');

		await page.locator('.eas-ephemeris__controls select').first().selectOption('date');
		await page.locator('.eas-ephemeris__controls input[type="date"]').fill('2026-06-21');

		await expect.poll(() => urls.at(-1) ?? '').toContain('mode=date');
		await expect.poll(() => urls.at(-1) ?? '').toContain('date=2026-06-21');
		await expect(page.locator('.eas-ephemeris__error')).toHaveCount(0);
	});

	test('TC-UC10-02: switching body, year, or topocentric location refreshes table and timezone', async ({
																											  page,
																										  }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/locations**', (route) =>
			route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_LOCATIONS),
			})
		);

		await page.route('**/wp-json/eas/v1/ephemeris**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_EPHEMERIS),
			});
		});

		await page.goto(ROUTE);

		const yearInput = page.locator('.eas-ephemeris__controls input[type="number"]');
		await yearInput.fill('2027');
		await expect.poll(() => urls.at(-1) ?? '').toContain('year=2027');

		const bodySelect = page.locator('.eas-ephemeris__options select').nth(0);
		await bodySelect.selectOption('mars');
		await expect.poll(() => urls.at(-1) ?? '').toContain('body=mars');

		const observerSelect = page.locator('.eas-ephemeris__options select').nth(1);
		await observerSelect.selectOption('topocentric');
		await expect.poll(() => urls.at(-1) ?? '').toContain('observer=topocentric');
		await expect(page.locator('.eas-ephemeris__table')).toContainText('Asimuut (°)');

		await page.locator('.eas-ephemeris__location select').selectOption('17');
		await expect.poll(() => urls.at(-1) ?? '').toContain('location_id=17');

		await page.locator('.eas-ephemeris__tz select').selectOption('utc');
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=UTC');
	});
});
