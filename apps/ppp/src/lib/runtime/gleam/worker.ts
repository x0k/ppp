import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'gleam-runtime/options';

import { gleamHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	gleamHost.compilerFactory(ctx, host, options)
);
