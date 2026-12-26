import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { pythonHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	pythonHost.compilerFactory(ctx, host, pythonHost.options.parse(rawOptions))
);
