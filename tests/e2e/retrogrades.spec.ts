import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

test.describe('UC-11: Retrograde Calendar', () => {

	test('TC-UC11-01: displays current-year retrograde calendar', async ({ page }) => {

		const currentYear = new Date().getFullYear();

		const requestedUrls: string[] = [];

		const SAMPLE_RETROGRADES = [
			{
				id: 1,
				body_name: 'Mercury',
				start_time: `${currentYear}-03-15T10:00:00Z`,
				end_time: `${currentYear}-04-07T14:00:00Z`,
				duration: '555 h 0 min',
				zodiac_position: 'Aries',
			},
			{
				id: 2,
				body_name: 'Venus',
				start_time: `${currentYear}-07-10T08:00:00Z`,
				end_time: `${currentYear}-08-20T16:00:00Z`,
				duration: '992 h 0 min',
				zodiac_position: 'Leo',
			},
		];

		await page.route('**/wp-json/eas/v1/retrogrades**', async (route) => {

			requestedUrls.push(route.request().url());

			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_RETROGRADES),
			});
		});

		await page.goto(ROUTES.retrogradesPage);

		await expect(
			page.locator(SELECTORS.retrograadid.root)
		).toBeVisible();

		await expect(
			page.locator(SELECTORS.retrograadid.startYearInput)
		).toHaveValue(String(currentYear));

		await expect(
			page.locator(SELECTORS.retrograadid.endYearInput)
		).toHaveValue(String(currentYear));

		await expect.poll(() => requestedUrls.at(-1) ?? '')
			.toContain(`start_year=${currentYear}`);

		await expect.poll(() => requestedUrls.at(-1) ?? '')
			.toContain(`end_year=${currentYear}`);

		const table = page.locator(
			SELECTORS.retrograadid.table
		);

		await expect(table).toBeVisible();


		const rows = page.locator(
			SELECTORS.retrograadid.rows
		);

		await expect(rows).toHaveCount(2);

		const mercuryRow = rows.filter({
			hasText: 'Merkuur'
		});

		await expect(mercuryRow).toContainText('15.03');
		await expect(mercuryRow).toContainText('07.04');

		const venusRow = rows.filter({
			hasText: 'Veenus'
		});

		await expect(venusRow).toContainText('10.07');
		await expect(venusRow).toContainText('20.08');

		await expect(table).toContainText('Aries');
		await expect(table).toContainText('Leo');

		await expect(
			page.locator(SELECTORS.retrograadid.errorAlert)
		).toHaveCount(0);

	});
	test('TC-UC11-02: filters retrogrades by Mars and 2026-2027 range', async ({ page }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/retrogrades**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.retrogradesPage);
		await page.locator(SELECTORS.retrograadid.startYearInput).fill('2026');
		await page.locator(SELECTORS.retrograadid.endYearInput).fill('2027');

		const filterGroup = page.locator(SELECTORS.retrograadid.filterGroup);
		await filterGroup.getByRole('button', { name: 'Tühjenda' }).click();
		await filterGroup.getByLabel('Marss').check();

		await expect.poll(() => urls.at(-1) ?? '').toContain('start_year=2026&end_year=2027');
	});


});
