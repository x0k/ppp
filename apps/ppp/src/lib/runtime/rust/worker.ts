import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { rustHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	rustHost.compilerFactory(ctx, host, rustHost.options.parse(rawOptions))
);
