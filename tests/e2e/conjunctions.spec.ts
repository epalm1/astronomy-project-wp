import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const SAMPLE_CONJUNCTIONS = [
	{
		planet1: 'Jupiter',
		planet2: 'Saturn',
		start_time: '2026-06-10T22:05:00.000Z',
		separation: 1.2,
	},
];

test.describe('UC-9: Conjunctions schedule (KonjunktsioonidTable)', () => {
	test('TC-UC9-01: renders conjunction rows and refreshes on 2026-2027 range', async ({
																							page,
																						}) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/conjunctions**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_CONJUNCTIONS),
			});
		});

		await page.goto(ROUTES.conjunctionsPage);

		await page.locator(SELECTORS.konjunktsioonid.startYearInput).fill('2026');
		await page.locator(SELECTORS.konjunktsioonid.endYearInput).fill('2027');

		await expect.poll(() => urls.at(-1) ?? '').toContain('start_year=2026&end_year=2027');
		await expect(page.locator(SELECTORS.konjunktsioonid.table)).toContainText('Jupiter');
		await expect(page.locator(SELECTORS.konjunktsioonid.table)).toContainText('Saturn');
		await expect(page.locator(SELECTORS.konjunktsioonid.table)).toContainText('1.2');
	});

	test('TC-UC9-02: clamps out-of-range years to 1800-2200', async ({ page }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/conjunctions**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.conjunctionsPage);

		await page.locator(SELECTORS.konjunktsioonid.startYearInput).fill('1750');
		await page.locator(SELECTORS.konjunktsioonid.endYearInput).fill('2250');

		await expect.poll(() => urls.at(-1) ?? '').toContain('start_year=1800&end_year=2200');
	});

	// Pending team decision on whether planet filtering will be added to KonjunktsioonidTable.
	test.fixme('TC-UC9-03: filter conjunctions by planet for 2026-2027', async ({ page }) => {
		await page.goto(ROUTES.conjunctionsPage);
	});

	test('timezone change updates query param and shifts conjunction times (Europe/Tallinn <-> UTC)', async ({
																												 page,
																											 }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/conjunctions**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_CONJUNCTIONS),
			});
		});

		await page.goto(ROUTES.conjunctionsPage);
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=Europe%2FTallinn');
		await expect(page.locator(SELECTORS.konjunktsioonid.table)).toContainText('11.06.2026');
		await expect(page.locator(SELECTORS.konjunktsioonid.table)).toContainText('01:05');

		await page.locator(SELECTORS.konjunktsioonid.tzSelect).selectOption('utc');
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=UTC');
		await expect(page.locator(SELECTORS.konjunktsioonid.table)).toContainText('10.06.2026');
		await expect(page.locator(SELECTORS.konjunktsioonid.table)).toContainText('22:05');
	});
});
