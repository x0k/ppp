import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'python-runtime/options';

import { pythonHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	pythonHost.compilerFactory(ctx, host, options)
);
