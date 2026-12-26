import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { rubyHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	rubyHost.compilerFactory(ctx, host, rubyHost.options.parse(rawOptions))
);
