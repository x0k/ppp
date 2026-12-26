import { createGleamHost } from 'gleam-runtime';
import compilerWasmUrl from 'gleam-runtime/compiler.wasm?url';

const stdlibIndexUrl = new URL(
	`${import.meta.env.BASE_URL.replace(/\/$/, '')}/assets/gleam`,
	globalThis.location.origin
).toString();

export const gleamHost = createGleamHost({ compilerWasmUrl, stdlibIndexUrl });
