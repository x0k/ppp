import { createRubyHost } from 'ruby-runtime';
import rubyWasmUrl from 'ruby-runtime/ruby.wasm?url';

export const rubyHost = createRubyHost({ rubyWasmUrl });
