import type { RemoteTestCompilerFactory } from 'libs/testing/actor';

import { isLanguage, type Language } from '#lib/language.ts';

import type { ProblemRuntimes } from './model';

type CodeModules = Record<string, () => Promise<string>>;
type FactoryModules<I, O> = Record<
	string,
	() => Promise<{ factory: RemoteTestCompilerFactory<I, O> }>
>;

function memoize<T>(load: () => Promise<T>): () => Promise<T> {
	let promise: Promise<T> | undefined;
	return () => {
		if (!promise) {
			promise = load().catch((error) => {
				promise = undefined;
				throw error;
			});
		}
		return promise;
	};
}

function collectRuntimeModules<T>(
	modules: Record<string, () => Promise<T>>,
	pattern: RegExp,
	kind: string
): Map<Language, () => Promise<T>> {
	const result = new Map<Language, () => Promise<T>>();
	for (const [key, load] of Object.entries(modules)) {
		const match = pattern.exec(key);
		if (!match) {
			throw new Error(`Invalid runtime ${kind} module path: ${key}`);
		}
		const language = match[1];
		if (!isLanguage(language)) {
			throw new Error(`Unknown runtime language "${language}" in ${key}`);
		}
		if (result.has(language)) {
			throw new Error(`Duplicate runtime ${kind} for language "${language}"`);
		}
		result.set(language, load);
	}
	return result;
}

export function createRuntimeLoaders<I, O>(
	codeModules: CodeModules,
	factoryModules: FactoryModules<I, O>
): ProblemRuntimes<I, O> {
	const codes = collectRuntimeModules(codeModules, /^\.\/([^/]+)\/code\.[^/]+$/, 'code');
	const factories = collectRuntimeModules(factoryModules, /^\.\/([^/]+)\/factory\.ts$/, 'factory');

	const runtimes: ProblemRuntimes<I, O> = {};
	for (const language of new Set([...codes.keys(), ...factories.keys()])) {
		const loadCode = codes.get(language);
		const loadFactory = factories.get(language);
		if (!loadCode) {
			throw new Error(`Missing runtime code for language "${language}"`);
		}
		if (!loadFactory) {
			throw new Error(`Missing runtime factory for language "${language}"`);
		}
		runtimes[language] = {
			loadCode: memoize(loadCode),
			loadFactory: memoize(async () => {
				const { factory } = await loadFactory();
				return factory;
			})
		};
	}
	return runtimes;
}
