import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const SAMPLE_ELONGATIONS = [
	{
		id: 1,
		body_name: 'Mercury',
		time: '2026-05-01T22:20:00.000Z',
		elongation: 21.4,
	},
	{
		id: 2,
		body_name: 'Venus',
		time: '2026-08-15T12:00:00.000Z',
		elongation: 45.8,
	},
];

test.describe('UC-8: Inner planet elongations (ElongatsioonidTable)', () => {
	test('TC-UC8-01: renders inner planet elongations and updates query params on range change', async ({
																											page,
																										}) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/elongations**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_ELONGATIONS),
			});
		});

		await page.goto(ROUTES.elongationsPage);

		await page.locator(SELECTORS.elongatsioonid.startYearInput).fill('2026');
		await page.locator(SELECTORS.elongatsioonid.endYearInput).fill('2027');

		await expect.poll(() => urls.at(-1) ?? '').toContain('start_year=2026&end_year=2027');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('Merkuur');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('Veenus');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('21,4');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('45,8');
	});

	test('TC-UC8-02: clamps out-of-range years to 1800-2200', async ({ page }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/elongations**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.elongationsPage);

		await page.locator(SELECTORS.elongatsioonid.startYearInput).fill('1750');
		await page.locator(SELECTORS.elongatsioonid.endYearInput).fill('2250');

		await expect.poll(() => urls.at(-1) ?? '').toContain('start_year=1800&end_year=2200');
	});

	test('TC-UC8-03: filters elongations by inner planet checkboxes and supports clear/all', async ({
																										page,
																									}) => {
		await page.route('**/wp-json/eas/v1/elongations**', async (route) => {
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_ELONGATIONS),
			});
		});

		await page.goto(ROUTES.elongationsPage);

		const filterGroup = page.locator(SELECTORS.elongatsioonid.filterGroup);
		await filterGroup.getByLabel('Merkuur').uncheck();

		await expect(page.locator(SELECTORS.elongatsioonid.table)).not.toContainText('Merkuur');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('Veenus');

		await filterGroup.getByRole('button', { name: 'Tühjenda' }).click();
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText(
			'Vali vähemalt üks planeet, et elongatsioone kuvada.'
		);

		await filterGroup.getByRole('button', { name: 'Kõik' }).click();
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('Merkuur');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('Veenus');
	});

	test('timezone change updates query param and shifts elongation times (Europe/Tallinn <-> UTC)', async ({
																												page,
																											}) => {
		const urls: string[] = [];
		const fixture = [
			{ id: 1, body_name: 'Venus', time: '2026-05-01T22:20:00.000Z', elongation: 45.1 },
		];

		await page.route('**/wp-json/eas/v1/elongations**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(fixture),
			});
		});

		await page.goto(ROUTES.elongationsPage);
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=Europe%2FTallinn');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('02.05.2026');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('01:20');

		await page.locator(SELECTORS.elongatsioonid.tzSelect).selectOption('utc');
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=UTC');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('01.05.2026');
		await expect(page.locator(SELECTORS.elongatsioonid.table)).toContainText('22:20');
	});
});
