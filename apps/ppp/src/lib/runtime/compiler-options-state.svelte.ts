import { LANGUAGES, type Language } from '#lib/language.ts';

import {
	createCompilerOptionsStorage,
	type CompilerOptionsByLanguage
} from './compiler-options.ts';

type CompilerOptionsByLanguageState = {
	[L in Language]: CompilerOptionsByLanguage[L];
};

export function createCompilerOptionsState(storage: Storage, keyPrefix: string) {
	const values = $state<CompilerOptionsByLanguageState>(
		Object.fromEntries(
			LANGUAGES.map((language) => [
				language,
				createCompilerOptionsStorage(storage, `${keyPrefix}-${language}`, language).load()
			])
		) as CompilerOptionsByLanguageState
	);

	return {
		values,
		snapshot<L extends Language>(language: L): CompilerOptionsByLanguage[L] {
			return $state.snapshot(values[language]) as CompilerOptionsByLanguage[L];
		},
		save(language: Language): void {
			createCompilerOptionsStorage(storage, `${keyPrefix}-${language}`, language).save(
				values[language]
			);
		}
	};
}
