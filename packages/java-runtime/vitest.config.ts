import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

const crossOriginIsolationHeaders = {
	'Cross-Origin-Embedder-Policy': 'require-corp',
	'Cross-Origin-Opener-Policy': 'same-origin'
};

export default defineConfig({
	server: {
		headers: crossOriginIsolationHeaders
	},
	test: {
		expect: { requireAssertions: true },
		browser: {
			enabled: true,
			provider: playwright(),
			instances: [{ browser: 'chromium', headless: true }]
		},
		include: ['test/**/*.test.ts']
	}
});
