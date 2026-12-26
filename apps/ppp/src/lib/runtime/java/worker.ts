import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { javaHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	javaHost.compilerFactory(ctx, host, javaHost.options.parse(rawOptions))
);
