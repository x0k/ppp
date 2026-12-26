import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'javascript-runtime/options';

import { jsHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	jsHost.compilerFactory(ctx, host, options)
);
