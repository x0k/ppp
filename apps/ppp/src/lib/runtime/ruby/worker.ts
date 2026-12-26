import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'ruby-runtime/options';

import { rubyHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	rubyHost.compilerFactory(ctx, host, options)
);
