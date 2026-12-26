import { createContext } from 'libs/context';
import { startTestCompilerActor } from 'libs/testing/actor';
import { optionsSchema } from 'javascript-runtime/options';

import { jsHost } from './host';

startTestCompilerActor(createContext(), optionsSchema, (ctx, host, universalFactory, options) =>
	universalFactory(ctx, jsHost.createTestConfig(host, options))
);
