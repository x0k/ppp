import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'php-runtime/options';

import { phpHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	phpHost.compilerFactory(ctx, host, options)
);
