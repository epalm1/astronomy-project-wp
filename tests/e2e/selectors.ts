export const ROUTES = {
	// TODO: Update with the actual LocalWP page slug where the block is embedded
	ephemerisPage: '/efemeriidid/',
};

export const SELECTORS = {
	navigation: {
		// TODO: Replace with actual tab role/label or data-testid from front-end code
		apogeesTab: '[data-testid="tab-apogees"]',
		eclipsesTab: '[data-testid="tab-eclipses"]',
	},
	apogees: {
		// TODO: Align with actual timeframe input, planet dropdown, and results table selectors
		timeframeInput: '[data-testid="apogees-timeframe"]',
		planetSelect: '[data-testid="apogees-planet-select"]',
		submitButton: '[data-testid="apogees-submit"]',
		table: '[data-testid="apogees-table"]',
		tableRows: '[data-testid="apogees-table"] tbody tr',
	},
	eclipses: {
		// TODO: Align with actual location selector, year/timeframe input, and table selectors
		locationSelect: '[data-testid="eclipses-location-select"]',
		timeframeInput: '[data-testid="eclipses-timeframe"]',
		submitButton: '[data-testid="eclipses-submit"]',
		table: '[data-testid="eclipses-table"]',
		tableRows: '[data-testid="eclipses-table"] tbody tr',
		emptyState: '[data-testid="eclipses-empty-state"]',
	},
};
