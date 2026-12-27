import type { Language } from '#lib/language.ts';

import { RUNTIME_APPROXIMATE_DOWNLOAD, RUNTIME_DOWNLOAD_THRESHOLD } from './runtime-download.ts';

export interface RuntimeDownloadConfirmation {
	readonly language: Language;
	readonly approximateBytes: number;
}

const APPROVAL_KEY_PREFIX = 'runtime-download-approved:';

function approvalKey(language: Language) {
	return `${APPROVAL_KEY_PREFIX}${language}`;
}

export function createRuntimeLoadingState(storage: Storage = localStorage) {
	let confirmation = $state.raw<RuntimeDownloadConfirmation | null>(null);
	let resolveConfirmation: ((accepted: boolean) => void) | null = null;
	let generation = 0;

	function isApproved(language: Language): boolean {
		try {
			return storage.getItem(approvalKey(language)) === 'true';
		} catch {
			return false;
		}
	}

	function markApproved(language: Language) {
		try {
			storage.setItem(approvalKey(language), 'true');
		} catch {
			// Ignore storage failures; the user will just be asked again later.
		}
	}

	function settle(accepted: boolean) {
		const resolve = resolveConfirmation;
		resolveConfirmation = null;
		confirmation = null;
		resolve?.(accepted);
	}

	function confirm(language: Language): Promise<boolean> {
		const approximateBytes = RUNTIME_APPROXIMATE_DOWNLOAD[language];
		if (approximateBytes <= RUNTIME_DOWNLOAD_THRESHOLD || isApproved(language)) {
			return Promise.resolve(true);
		}
		settle(false);
		confirmation = { language, approximateBytes };
		return new Promise<boolean>((resolve) => {
			resolveConfirmation = resolve;
		});
	}

	function reset() {
		generation++;
		settle(false);
	}

	async function withLoading<T>(
		language: Language,
		load: () => Promise<T>
	): Promise<T | undefined> {
		const current = ++generation;
		if (!(await confirm(language))) {
			return undefined;
		}
		if (current !== generation) {
			return undefined;
		}
		const result = await load();
		return current === generation ? result : undefined;
	}

	return {
		get confirmation() {
			return confirmation;
		},
		withLoading,
		approve() {
			const current = confirmation;
			if (current === null) {
				return;
			}
			markApproved(current.language);
			settle(true);
		},
		cancel() {
			settle(false);
		},
		reset
	};
}

export type RuntimeLoadingState = ReturnType<typeof createRuntimeLoadingState>;
