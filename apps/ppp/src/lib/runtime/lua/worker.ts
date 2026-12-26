import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { luaHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	luaHost.compilerFactory(ctx, host, luaHost.options.parse(rawOptions))
);
