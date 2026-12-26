import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { phpHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	phpHost.compilerFactory(ctx, host, phpHost.options.parse(rawOptions))
);
