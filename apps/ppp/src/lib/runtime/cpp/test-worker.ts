import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { CppTestWorkerConfig } from 'cpp-runtime';

import { cppHost } from './host';

startTestCompilerActor<CppTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, cppHost.createTestConfig(host, cppHost.options.parse(rawOptions)))
);

export type { CppTestWorkerConfig };
