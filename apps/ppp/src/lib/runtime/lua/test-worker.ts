import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { LuaTestWorkerConfig } from 'lua-runtime';

import { luaHost } from './host';

startTestCompilerActor<LuaTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, luaHost.createTestConfig(host, luaHost.options.parse(rawOptions)))
);

export type { LuaTestWorkerConfig };
