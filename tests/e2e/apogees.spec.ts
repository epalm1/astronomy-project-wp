import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

test.describe('UC-10: Looking up the apogees of planets', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto(ROUTES.ephemerisPage);
		await page.locator(SELECTORS.navigation.apogeesTab).click();
	});

	test('displays apogee and perihelion extremes across planets for a selected timeframe', async ({
																									   page,
																								   }) => {
		await page.locator(SELECTORS.apogees.timeframeInput).fill('2026');
		await page.locator(SELECTORS.apogees.submitButton).click();

		const table = page.locator(SELECTORS.apogees.table);
		await expect(table).toBeVisible();

		const rows = page.locator(SELECTORS.apogees.tableRows);
		await expect(rows.first()).toBeVisible();

		// Verify table renders planet name, minimal distance + date, and maximal distance + date
		await expect(table).toContainText(/Mercury|Venus|Earth|Moon|Mars|Jupiter|Saturn|Uranus|Neptune/i);
		await expect(table).toContainText(/\d{4}-\d{2}-\d{2}/);
		await expect(table).toContainText(/km/i);
	});

	test('filters apogee results when a specific planet is selected', async ({ page }) => {
		await page.locator(SELECTORS.apogees.timeframeInput).fill('2026');
		// TODO: Match exact option value/label used in the planet dropdown (e.g., 'Mars' or body ID '6')
		await page.locator(SELECTORS.apogees.planetSelect).selectOption({ label: 'Mars' });
		await page.locator(SELECTORS.apogees.submitButton).click();

		const rows = page.locator(SELECTORS.apogees.tableRows);
		await expect(rows).toHaveCount(1);
		await expect(rows.first()).toContainText(/Mars/i);
		await expect(rows.first()).toContainText(/2026-/);
	});
});
