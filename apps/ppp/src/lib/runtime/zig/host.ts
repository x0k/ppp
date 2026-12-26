import { createZigHost } from 'zig-runtime';
import zigWasmUrl from 'zig-runtime/zig.wasm?url';
import compilerRtUrl from 'zig-runtime/lib/libcompiler_rt.a?url';
import stdLibUrl from 'zig-runtime/lib/zig.tar.gz?url';

export const zigHost = createZigHost({ zigWasmUrl, compilerRtUrl, stdLibUrl });
