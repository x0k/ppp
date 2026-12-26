import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { zigHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	zigHost.compilerFactory(ctx, host, zigHost.options.parse(rawOptions))
);
