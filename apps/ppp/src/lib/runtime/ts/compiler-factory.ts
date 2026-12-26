import { redirect, createLogger } from 'libs/logger';
import type { CompilerFactory, Program } from 'libs/compiler';
import type { Streams } from 'libs/io';
import { JsProgram } from 'javascript-runtime';
import { TsModuleCompiler } from 'typescript-runtime';

import tscWasmUrl from 'typescript-runtime/tsc.wasm?url';

import { createCachedFetch } from '#lib/fetch.ts';

export const makeTsCompiler: CompilerFactory<Streams, Program> = async (ctx, streams) => {
	const logger = createLogger(streams.out);
	const patchedConsole = redirect(globalThis.console, logger);
	const fetcher = await createCachedFetch('ts-cache@', tscWasmUrl);
	const compiler = await TsModuleCompiler.create(
		await WebAssembly.compileStreaming(fetcher(tscWasmUrl, { signal: ctx.signal }))
	);
	logger.info(`Loaded ${tscWasmUrl}`);
	return {
		async compile(_, files) {
			const modules = files.map((file) => ({
				filename: file.filename,
				content: compiler.compile(file.content)
			}));
			return new JsProgram(modules, patchedConsole);
		}
	};
};
