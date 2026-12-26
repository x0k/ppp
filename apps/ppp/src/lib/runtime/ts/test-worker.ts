import { createContext } from 'libs/context';
import { startTestCompilerActor } from 'libs/testing/actor';
import { optionsSchema } from 'typescript-runtime/options';

import { tsHost } from './host';

startTestCompilerActor(createContext(), optionsSchema, (ctx, host, universalFactory, options) =>
	universalFactory(ctx, tsHost.createTestConfig(host, options))
);
