import { createContext } from 'libs/context';
import { startTestCompilerActor } from 'libs/testing/actor';
import { optionsSchema } from 'lua-runtime/options';

import { luaHost } from './host';

startTestCompilerActor(createContext(), optionsSchema, (ctx, host, universalFactory, options) =>
	universalFactory(ctx, luaHost.createTestConfig(host, options))
);
