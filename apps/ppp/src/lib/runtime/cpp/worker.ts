import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'cpp-runtime/options';

import { cppHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	cppHost.compilerFactory(ctx, host, options)
);
