import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

const SAMPLE_MOON_PHASES = [
	{ id: 1, time_UTC: '2026-07-14T22:30:00.000Z', phase: 0 },
	{ id: 2, time_UTC: '2026-01-18T23:00:00.000Z', phase: 2 },
];

test.describe('UC-2: Moon phases table (MoonPhases)', () => {
	test('renders lunar phase rows and commits year updates', async ({ page }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/moon-phases**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_MOON_PHASES),
			});
		});

		await page.goto(ROUTES.moonPhasesPage);

		const yearInput = page.locator(SELECTORS.kuufaasid.yearInput);
		await yearInput.fill('2026');
		await yearInput.press('Enter');

		await expect.poll(() => urls.at(-1) ?? '').toContain('year=2026');
		await expect(page.locator(SELECTORS.kuufaasid.rows)).toHaveCount(1);
	});

	test('clamps out-of-range year input to 1800-2200 on blur', async ({ page }) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/moon-phases**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([]),
			});
		});

		await page.goto(ROUTES.moonPhasesPage);

		const yearInput = page.locator(SELECTORS.kuufaasid.yearInput);
		await yearInput.fill('1750');
		await yearInput.blur();

		await expect.poll(() => urls.at(-1) ?? '').toContain('year=1800');
	});

	test('timezone toggle updates query param and shifts .moon-phase-date / .moon-phase-time cells', async ({
																												page,
																											}) => {
		const urls: string[] = [];

		await page.route('**/wp-json/eas/v1/moon-phases**', async (route) => {
			urls.push(route.request().url());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify(SAMPLE_MOON_PHASES),
			});
		});

		await page.goto(ROUTES.moonPhasesPage);
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=Europe%2FTallinn');
		await expect(page.locator(SELECTORS.kuufaasid.dateFields).first()).toContainText('15.07');
		await expect(page.locator(SELECTORS.kuufaasid.timeFields).first()).toHaveText('01:30');

		await page.locator(SELECTORS.kuufaasid.tzSelect).selectOption('utc');
		await expect.poll(() => urls.at(-1) ?? '').toContain('timezone=UTC');
		await expect(page.locator(SELECTORS.kuufaasid.dateFields).first()).toContainText('14.07');
		await expect(page.locator(SELECTORS.kuufaasid.timeFields).first()).toHaveText('22:30');
	});
});
