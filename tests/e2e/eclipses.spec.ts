import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

test.describe('UC-8: Accessing eclipses timeline boundaries', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto(ROUTES.ephemerisPage);
		await page.locator(SELECTORS.navigation.eclipsesTab).click();
	});

	test('displays global and local eclipse timeline details for selected location and timeframe', async ({
																											  page,
																										  }) => {
		// TODO: Match exact location option value/label (e.g., 'Tartu, Estonia')
		await page.locator(SELECTORS.eclipses.locationSelect).selectOption({ label: 'Tartu, Estonia' });
		await page.locator(SELECTORS.eclipses.timeframeInput).fill('2026');
		await page.locator(SELECTORS.eclipses.submitButton).click();

		const table = page.locator(SELECTORS.eclipses.table);
		await expect(table).toBeVisible();

		const rows = page.locator(SELECTORS.eclipses.tableRows);
		await expect(rows.first()).toBeVisible();

		// Verify timestamps, duration/visibility info, and solar/lunar classification appear
		await expect(table).toContainText(/Solar|Lunar|Päikese|Kuu/i);
		await expect(table).toContainText(/\d{2}:\d{2}/);
		await expect(table).toContainText(/%/);
	});

	test('Step 3A: shows empty-state message when no eclipses match the selected timeframe', async ({
																										page,
																									}) => {
		// Intercept the plugin eclipse query/REST endpoint so empty-timeframe behavior is deterministic
		// TODO: Replace '**/wp-json/**' with the exact REST/AJAX endpoint used by the eclipses view
		await page.route('**/wp-json/**', async (route) => {
			if (route.request().url().includes('eclipse')) {
				await route.fulfill({
					status: 200,
					contentType: 'application/json',
					body: JSON.stringify([]),
				});
				return;
			}
			await route.continue();
		});

		await page.locator(SELECTORS.eclipses.locationSelect).selectOption({ label: 'Tartu, Estonia' });
		await page.locator(SELECTORS.eclipses.timeframeInput).fill('2026');
		await page.locator(SELECTORS.eclipses.submitButton).click();

		await expect(
			page.getByText('No solar or lunar eclipses recorded for the selected time frame.')
		).toBeVisible();
		await expect(page.locator(SELECTORS.eclipses.tableRows)).toHaveCount(0);
	});
});
