import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { dotnetHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	dotnetHost.compilerFactory(ctx, host, dotnetHost.options.parse(rawOptions))
);
