import { createCppHost } from 'cpp-runtime';
import clangWasmUrl from 'cpp-runtime/clang.wasm?url';
import lldWasmUrl from 'cpp-runtime/lld.wasm?url';
import sysrootUrl from 'cpp-runtime/sysroot.tar?url';

export const cppHost = createCppHost({ clangWasmUrl, lldWasmUrl, sysrootUrl });
