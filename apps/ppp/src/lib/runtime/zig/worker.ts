import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'zig-runtime/options';

import { zigHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	zigHost.compilerFactory(ctx, host, options)
);
