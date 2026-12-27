import { test, expect } from '@playwright/test';
import { ROUTES, SELECTORS } from './selectors';

test.describe('UC-1: Standard time & DST conversion', () => {
	test.use({ timezoneId: 'Europe/Tallinn' });

	test('TC-UC1-01: formats January UTC event in local standard time without manual offset', async ({ page }) => {
		await page.route('**/wp-json/eas/v1/apsides**', (route) =>
			route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify([
					{ id: 1, body_name: 'Mars', type: 1, time: '2026-01-14T22:00:00Z' },
				]),
			})
		);

		await page.goto(ROUTES.ephemerisPage);
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('15.01.2026');
		await expect(page.locator(SELECTORS.apsiidid.table)).toContainText('00:00');
	});
});
