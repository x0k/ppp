import { PHP, loadPHPRuntime, setPhpIniEntries, type EmscriptenOptions } from '@php-wasm/universal';
import type { Context } from 'libs/context';

import type { PhpOptions } from './options.js';

// @ts-expect-error hack
import * as phpModule from '/node_modules/@php-wasm/web-8-5/jspi/php_8_5.js';

function createPhpIniEntries(options: PhpOptions): Record<string, string> {
	return {
		memory_limit: options.memoryLimit,
		display_errors: options.displayErrors ? '1' : '0',
		error_reporting: options.reportErrors ? 'E_ALL' : '0'
	};
}

export async function phpCompilerFactory(
	ctx: Context,
	instantiateWasm: EmscriptenOptions['instantiateWasm'],
	options: PhpOptions
) {
	const phpRuntime = await loadPHPRuntime(phpModule, {
		instantiateWasm
	});
	const php = new PHP(phpRuntime);
	await setPhpIniEntries(php, createPhpIniEntries(options));
	ctx.onCancel(() => {
		php.exit(1);
	});
	return php;
}
