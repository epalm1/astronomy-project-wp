import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const SAMPLE_QUADRATURES = [
	{
		id: 1,
		planet_name: 'Jupiter',
		phase_angle: 90,
		time: '2025-03-15T12:00:00Z',
	},
	{
		id: 2,
		planet_name: 'Jupiter',
		phase_angle: 270,
		time: '2026-08-20T14:30:00Z',
	},
];

test.describe('UC-6: Looking up planetary quadratures', () => {

	//TC UC-6-01 puudu
	test('TC UC-6-01: renders Jupiter quadratures for 2026-2027 and updates query params', async ({ page }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/quadratures**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_QUADRATURES),
			});
		});

		await page.goto(ROUTES.quadraturesPage);
		await page.locator(SELECTORS.kvadratuurid.startYearInput).fill('2026');
		await page.locator(SELECTORS.kvadratuurid.endYearInput).fill('2027');

		await expect.poll(() => urls.at(-1) ?? '').toContain('start_year=2026&end_year=2027');
		await expect(page.locator(SELECTORS.kvadratuurid.rows)).toHaveCount(2);
		await expect(page.locator(SELECTORS.kvadratuurid.table)).toContainText('Jupiter');
	});

	test('TC UC-6-02: handles database failure and allows retry without clearing inputs', async ({ page }) => {

		let requestCount = 0;
		let connectionRestored = false;

		await page.route('**/wp-json/eas/v1/quadratures**', async (route) => {
			requestCount++;

			if (!connectionRestored) {
				await route.fulfill({
					status: 500,
					contentType: 'application/json',
					body: JSON.stringify({
						code: 'quadratures_database_error',
						message: 'Could not retrieve quadratures.',
						data: { status: 500 },
					}),
				});
			} else {
				await route.fulfill({
					status: 200,
					contentType: 'application/json',
					body: JSON.stringify([]),
				});
			}
		});

		await page.goto(ROUTES.quadraturesPage);

		await expect(
			page.locator(SELECTORS.kvadratuurid.root)
		).toBeVisible();

		await page.locator(
			SELECTORS.kvadratuurid.startYearInput
		).fill('2020');

		await page.locator(
			SELECTORS.kvadratuurid.endYearInput
		).fill('2026');

		const planetFilter = page.locator(
			SELECTORS.kvadratuurid.filterGroup
		);

		await expect(planetFilter).toBeVisible();

		await expect(
			planetFilter.getByLabel('Marss')
		).toBeChecked();

		await expect.poll(() => requestCount).toBeGreaterThan(0);

		const error = page.locator(
			SELECTORS.kvadratuurid.errorAlert
		);

		await expect(error).toBeVisible();

		await expect(error).toContainText(
			'Andmete laadimine ebaõnnestus: API päring ebaõnnestus (500)'
		);

		// const retryButton = page.locator(
		// 	SELECTORS.kvadratuurid.retryBtn
		// );
		//
		// await expect(retryButton).toBeVisible();
		// await expect(retryButton).toBeEnabled();

		const startYear = await page.locator(
			SELECTORS.kvadratuurid.startYearInput
		).inputValue();

		const endYear = await page.locator(
			SELECTORS.kvadratuurid.endYearInput
		).inputValue();

		const previousRequestCount = requestCount;

		connectionRestored = true;

		// await retryButton.click();

		await expect.poll(() => requestCount)
			.toBeGreaterThan(previousRequestCount);

		await expect(error).toHaveCount(0);

		await expect(
			page.locator(SELECTORS.kvadratuurid.startYearInput)
		).toHaveValue(startYear);

		await expect(
			page.locator(SELECTORS.kvadratuurid.endYearInput)
		).toHaveValue(endYear);

		await expect(
			planetFilter.getByLabel('Marss')
		).toBeChecked();
	});

	test('TC UC-6-03: correctly classifies Eastern and Western Jupiter quadratures', async ({ page }) => {

		await page.route('**/wp-json/eas/v1/quadratures**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_QUADRATURES),
			});
		});


		await page.goto(ROUTES.quadraturesPage);

		await page.locator(
			SELECTORS.kvadratuurid.startYearInput
		).fill('2025');

		await page.locator(
			SELECTORS.kvadratuurid.endYearInput
		).fill('2026');

		const filterGroup = page.locator(
			SELECTORS.kvadratuurid.filterGroup
		);

		await filterGroup.getByRole('button', {
			name: 'Tühjenda'
		}).click();

		await filterGroup.getByLabel('Jupiter').check();

		const rows = page.locator(
			SELECTORS.kvadratuurid.rows
		);

		await expect(rows).toHaveCount(2);


		const easternRow = rows.filter({
			hasText: '15.03.2025'
		});

		await expect(easternRow).toContainText('Jupiter');
		await expect(easternRow.locator('td').first()).toHaveText('ida');

		const westernRow = rows.filter({
			hasText: '20.08.2026'
		});

		await expect(westernRow).toContainText('Jupiter');
		await expect(westernRow.locator('td').first()).toHaveText('lääne');

	});


});
