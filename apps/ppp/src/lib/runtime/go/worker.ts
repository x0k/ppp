import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { goHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	goHost.compilerFactory(ctx, host, goHost.options.parse(rawOptions))
);
