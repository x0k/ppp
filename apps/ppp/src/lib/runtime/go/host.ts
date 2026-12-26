import { createGoHost } from 'go-runtime';
import compilerWasmUrl from 'go-runtime/compiler.wasm?url';

export const goHost = createGoHost({ compilerWasmUrl });
