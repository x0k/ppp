import { Language } from '#lib/language.ts';

export const RUNTIME_DOWNLOAD_THRESHOLD = 5 * 1024 * 1024;

const MiB = 1024 * 1024;

/**
 * Coarse first-load download estimates for each runtime.
 * These are intentionally approximate and only used for the one-time warning.
 */
export const RUNTIME_APPROXIMATE_DOWNLOAD: Record<Language, number> = {
	[Language.JavaScript]: 0,
	[Language.TypeScript]: 50 * MiB,
	[Language.Python]: 15 * MiB,
	[Language.PHP]: 50 * MiB,
	[Language.Go]: 70 * MiB,
	[Language.Rust]: 180 * MiB,
	[Language.Gleam]: 6 * MiB,
	[Language.CSharp]: 55 * MiB,
	[Language.Java]: 35 * MiB,
	[Language.Ruby]: 30 * MiB,
	[Language.Zig]: 7 * MiB,
	[Language.Cpp]: 90 * MiB,
	[Language.Lua]: 1 * MiB
};

export function formatApproximateDownloadSize(bytes: number): string {
	const mib = Math.max(1, Math.round(bytes / MiB));
	return `${mib} MiB`;
}
