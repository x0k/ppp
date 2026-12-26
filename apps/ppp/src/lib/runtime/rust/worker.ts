import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'rust-runtime/options';

import { rustHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	rustHost.compilerFactory(ctx, host, options)
);
