import { startCompilerActor } from 'libs/compiler/actor';
import { createContext } from 'libs/context';

import { gleamHost } from './host';

startCompilerActor(createContext(), (ctx, host, rawOptions) =>
	gleamHost.compilerFactory(ctx, host, gleamHost.options.parse(rawOptions))
);
