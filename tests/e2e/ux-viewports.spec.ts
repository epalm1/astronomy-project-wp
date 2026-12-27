// import { test, expect, Locator } from '@playwright/test';
// import { ROUTES, SELECTORS } from './selectors';
//
// const VIEWPORT_ROUTES = Object.values(ROUTES);
//
// const VIEWPORTS = [
// 	{ name: 'desktop', width: 1440, height: 900 },
// 	{ name: 'tablet', width: 768, height: 1024 },
// 	{ name: 'phone', width: 390, height: 844 },
// ] as const;
//
// const YEAR_INPUT_LOCATOR = [
// 	SELECTORS.apsiidid.startYearInput,
// 	SELECTORS.apsiidid.endYearInput,
// 	SELECTORS.ephemeris.yearInput,
// 	SELECTORS.kuufaasid.yearInput,
// 	'input[id*="year" i]',
// 	'input[name*="year" i]',
// 	'input[aria-label*="year" i]',
// 	'input[aria-label*="aasta" i]',
// ].join(', ');
//
// async function expectNotClippedByNativeSpinner(input: Locator) {
// 	await expect(input).toBeVisible();
//
// 	const metrics = await input.evaluate((el) => {
// 		const htmlInput = el as HTMLInputElement;
// 		const rect = htmlInput.getBoundingClientRect();
// 		const style = window.getComputedStyle(htmlInput);
// 		const paddingRight = parseFloat(style.paddingRight) || 0;
//
// 		// Conservative check: text content shouldn't overflow past the input box
// 		// or collide with the right-side spinner zone on number inputs.
// 		const textFitsScrollWidth = htmlInput.scrollWidth <= htmlInput.clientWidth + 1;
// 		const hasWidth = rect.width >= 64;
//
// 		return {
// 			value: htmlInput.value,
// 			rectWidth: rect.width,
// 			clientWidth: htmlInput.clientWidth,
// 			scrollWidth: htmlInput.scrollWidth,
// 			paddingRight,
// 			textFitsScrollWidth,
// 			hasWidth,
// 		};
// 	});
//
// 	expect(metrics.hasWidth, `Input too narrow for "${metrics.value}"`).toBe(true);
// 	expect(
// 		metrics.textFitsScrollWidth,
// 		`Value "${metrics.value}" overflows input (scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth})`
// 	).toBe(true);
// }
//
// test.describe('UX viewports & year-input visibility (UC-12 / comfort)', () => {
// 	for (const vp of VIEWPORTS) {
// 		test.describe(`${vp.name} (${vp.width}x${vp.height})`, () => {
// 			test.use({ viewport: { width: vp.width, height: vp.height } });
//
// 			for (const route of VIEWPORT_ROUTES) {
// 				test(`${route} has no horizontal overflow and readable year inputs`, async ({ page }) => {
// 					await page.goto(route, { waitUntil: 'domcontentloaded' });
//
// 					const overflow = await page.evaluate(() => {
// 						const doc = document.documentElement;
// 						return doc.scrollWidth - doc.clientWidth;
// 					});
// 					expect(overflow, `Horizontal overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(1);
//
// 					const yearInputs = page.locator(YEAR_INPUT_LOCATOR);
// 					const count = await yearInputs.count();
//
// 					for (let i = 0; i < count; i++) {
// 						const input = yearInputs.nth(i);
// 						if (await input.isVisible()) {
// 							await expectNotClippedByNativeSpinner(input);
// 						}
// 					}
// 				});
// 			}
// 		});
// 	}
// });
