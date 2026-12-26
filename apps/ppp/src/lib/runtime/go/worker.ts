import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'go-runtime/options';

import { goHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	goHost.compilerFactory(ctx, host, options)
);
