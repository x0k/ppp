import { createLuaHost } from 'lua-runtime';
import glueWasmUrl from 'lua-runtime/glue.wasm?url';

export const host = createLuaHost({ glueWasmUrl });
