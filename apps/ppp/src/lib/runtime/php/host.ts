import { createPhpHost } from 'php-runtime';
import phpWasmUrl from 'php-runtime/php.wasm?url';

export const phpHost = createPhpHost({ phpWasmUrl });
