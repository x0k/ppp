import { createTsHost } from 'typescript-runtime';
import tscWasmUrl from 'typescript-runtime/tsc.wasm?url';

export const tsHost = createTsHost({ tscWasmUrl });
