import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { cppHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	cppHost.compilerFactory(ctx, host, cppHost.options.parse(rawOptions))
);
