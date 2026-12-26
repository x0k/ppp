import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'typescript-runtime/options';

import { tsHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	tsHost.compilerFactory(ctx, host, options)
);
