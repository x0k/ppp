import { createContext } from 'libs/context';
import { startTestCompilerActor } from 'libs/testing/actor';
import { optionsSchema } from 'ruby-runtime/options';

import { rubyHost } from './host';

startTestCompilerActor(createContext(), optionsSchema, (ctx, host, universalFactory, options) =>
	universalFactory(ctx, rubyHost.createTestConfig(host, options))
);
