import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';
import { optionsSchema } from 'java-runtime/options';

import { javaHost } from './host';

startCompilerActor(createContext(), optionsSchema, (ctx, host, options) =>
	javaHost.compilerFactory(ctx, host, options)
);
