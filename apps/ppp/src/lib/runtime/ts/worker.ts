import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { tsHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	tsHost.compilerFactory(ctx, host, tsHost.options.parse(rawOptions))
);
