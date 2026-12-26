import { createRustHost } from 'rust-runtime';
import miriWasmUrl from 'rust-runtime/miri.wasm?url';

const libsUrls = import.meta.glob('/node_modules/rust-runtime/dist/lib/*', {
	eager: true,
	import: 'default',
	query: '?url'
}) as Record<string, string>;

const libs = Object.fromEntries(Object.entries(libsUrls).map(([lib, url]) => [lib.slice(36), url]));

export const rustHost = createRustHost({ miriWasmUrl, libs });
