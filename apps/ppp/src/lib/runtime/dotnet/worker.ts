import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'dotnet-runtime/options';

import { dotnetHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	dotnetHost.compilerFactory(ctx, host, options)
);
