import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { jsHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	jsHost.compilerFactory(ctx, host, jsHost.options.parse(rawOptions))
);
