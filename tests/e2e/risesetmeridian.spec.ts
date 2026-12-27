import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const BODIES = [
	'sun',
	'moon',
	'mercury',
	'venus',
	'mars',
	'jupiter',
	'saturn',
	'uranus',
	'neptune',
];

const SAMPLE_LOCATIONS = [
	{
		id: 16,
		name: 'Tallinn',
		latitude: 59.437,
		longitude: 24.7536,
		elevation: 35,
	},
	{
		id: 17,
		name: 'Tartu',
		latitude: 58.3776,
		longitude: 26.729,
		elevation: 60,
	},
];

test.describe('UC-7: Rise, Set and Meridian Times', () => {

	test('TC-UC7-01: displays rise, meridian and set times for Sun, Moon and planets', async ({ page }) => {

		const requestedBodies: string[] = [];


		await page.route('**/wp-json/eas/v1/locations**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_LOCATIONS),
			});
		});

		await page.route('**/wp-json/eas/v1/risesetmeridian**', async (route) => {

			const url = new URL(route.request().url());

			const body = url.searchParams.get('body');

			if (body) {
				requestedBodies.push(body);
			}

			const date = url.searchParams.get('start_date');

			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([
					{
						date,
						rise: ['2026-06-15T03:00:00Z'],
						meridian: '2026-06-15T10:00:00Z',
						set: ['2026-06-15T19:00:00Z'],
						meridian_azimuth: 180,
						meridian_altitude: 50,
					},
				]),
			});
		});

		await page.goto(ROUTES.riseSetMeridianPage);

		await page.locator(
			SELECTORS.risesetmeridian.startDateInput
		).fill('2026-06-15');

		await page.locator(
			SELECTORS.risesetmeridian.endDateInput
		).fill('2026-06-15');

		await page.locator(
			SELECTORS.risesetmeridian.tzSelect
		).selectOption('utc');

		const bodySelect = page.locator(
			SELECTORS.risesetmeridian.bodySelect
		);

		const rows = page.locator(
			SELECTORS.risesetmeridian.rows
		);

		for (const body of BODIES) {

			await bodySelect.selectOption(body);

			await expect.poll(() => requestedBodies.at(-1))
				.toBe(body);

			await expect(
				page.locator(SELECTORS.risesetmeridian.table)
			).toBeVisible();

			await expect(rows).toHaveCount(1);

			const cells = rows.first().locator('td');

			await expect(cells.nth(0))
				.toContainText('03:00');

			await expect(cells.nth(1))
				.toContainText('10:00');

			await expect(cells.nth(2))
				.toContainText('19:00');

			await expect(cells.nth(3))
				.toContainText('180');

			await expect(cells.nth(4))
				.toContainText('50');

			await expect(
				page.locator(SELECTORS.risesetmeridian.errorAlert)
			).toHaveCount(0);
		}


		for (const body of BODIES) {
			expect(requestedBodies).toContain(body);
		}

	});
	test('TC-UC7-02: updates timestamps when location or timezone changes', async ({ page }) => {

		const requestedLocations: string[] = [];

		// Mock locations
		await page.route('**/wp-json/eas/v1/locations**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_LOCATIONS),
			});
		});


		await page.route('**/wp-json/eas/v1/risesetmeridian**', async (route) => {

			const url = new URL(route.request().url());

			const locationId = url.searchParams.get('location_id');

			if (locationId) {
				requestedLocations.push(locationId);
			}

			const isTallinn = locationId === '16';

			const data = [
				{
					date: '2026-06-15',
					rise: [
						isTallinn
							? '2026-06-15T03:00:00Z'
							: '2026-06-15T03:30:00Z',
					],
					meridian: isTallinn
						? '2026-06-15T10:00:00Z'
						: '2026-06-15T10:30:00Z',
					set: [
						isTallinn
							? '2026-06-15T19:00:00Z'
							: '2026-06-15T19:30:00Z',
					],
					meridian_azimuth: 180,
					meridian_altitude: 50,
				},
			];

			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(data),
			});
		});

		await page.goto(ROUTES.riseSetMeridianPage);

		await page.locator(
			SELECTORS.risesetmeridian.startDateInput
		).fill('2026-06-15');

		await page.locator(
			SELECTORS.risesetmeridian.endDateInput
		).fill('2026-06-15');

		const tzSelect = page.locator(
			SELECTORS.risesetmeridian.tzSelect
		);

		const locationSelect = page.locator(
			SELECTORS.risesetmeridian.locationSelect
		);

		await tzSelect.selectOption('utc');

		await locationSelect.selectOption('16');

		const rows = page.locator(
			SELECTORS.risesetmeridian.rows
		);

		await expect(rows.first().locator('td').nth(0))
			.toContainText('03:00');

		await expect(rows.first().locator('td').nth(1))
			.toContainText('10:00');

		await expect(rows.first().locator('td').nth(2))
			.toContainText('19:00');

		await locationSelect.selectOption('17');

		await expect.poll(() => requestedLocations.at(-1))
			.toBe('17');

		await expect(rows.first().locator('td').nth(0))
			.toContainText('03:30');

		await expect(rows.first().locator('td').nth(1))
			.toContainText('10:30');

		await expect(rows.first().locator('td').nth(2))
			.toContainText('19:30');

		await tzSelect.selectOption('loc');

		await expect(rows.first().locator('td').nth(0))
			.toContainText('06:30');

		await expect(rows.first().locator('td').nth(1))
			.toContainText('13:30');

		await expect(rows.first().locator('td').nth(2))
			.toContainText('22:30');

		await expect(
			page.locator(SELECTORS.risesetmeridian.startDateInput)
		).toHaveValue('2026-06-15');

		await expect(
			page.locator(SELECTORS.risesetmeridian.endDateInput)
		).toHaveValue('2026-06-15');

		await expect(
			page.locator(SELECTORS.risesetmeridian.errorAlert)
		).toHaveCount(0);

	});

});
