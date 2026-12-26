import type { Context } from '#libs/context';
import type { Streams } from '#libs/io';
import type { JsonValue } from '#libs/json';

export interface Program {
	run: (ctx: Context) => Promise<void>;
}

export interface File {
	filename: string;
	content: string;
}

export interface Compiler<P> {
	compile: (ctx: Context, files: File[]) => Promise<P>;
}

export type EmptyOptions = Record<string, never>;

export interface OptionsSpec<O extends JsonValue> {
	readonly defaults: O;
	parse(value: JsonValue | undefined): O;
}

export function createEmptyOptionsSpec(language: string): OptionsSpec<EmptyOptions> {
	return {
		defaults: {},
		parse(value) {
			if (value === undefined) {
				return {};
			}
			if (typeof value !== 'object' || value === null || Array.isArray(value)) {
				throw new Error(`${language} compiler options must be an object`);
			}
			const keys = Object.keys(value);
			if (keys.length > 0) {
				throw new Error(`Unknown ${language} compiler options: ${keys.join(', ')}`);
			}
			return {};
		}
	};
}

export type RuntimeHost = Streams;

export type RuntimeCompilerFactory<O extends JsonValue, P> = (
	ctx: Context,
	host: RuntimeHost,
	options: O
) => Promise<Compiler<P>>;
