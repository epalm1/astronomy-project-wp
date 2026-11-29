export const ROUTES = {
	ephemerisPage: 'efemeriidid/apsiidid',
};

export const SELECTORS = {
	apsiidid: {
		root: '.eas-apsiidid',
		startYearInput: 'input[aria-label="Algusaasta"]',
		endYearInput: 'input[aria-label="Lõppaasta"]',
		tzSelect: '.eas-apsiidid__select',
		back10Btn: 'button[aria-label="10 aastat tagasi"]',
		back1Btn: 'button[aria-label="1 aasta tagasi"]',
		forward1Btn: 'button[aria-label="1 aasta edasi"]',
		forward10Btn: 'button[aria-label="10 aastat edasi"]',
		table: '.eas-apsiidid__table',
		rows: '.eas-apsiidid__table tbody tr',
		errorAlert: '.eas-apsiidid__error[role="alert"]',
		dateFields: '.datefield_normal',
		timeFields: '.timefield_normal',
	},
};
