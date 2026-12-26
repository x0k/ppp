import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'lua-runtime/options';

import { luaHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	luaHost.compilerFactory(ctx, host, options)
);
