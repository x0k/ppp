import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { TsTestWorkerConfig } from 'typescript-runtime';

import { tsHost } from './host';

startTestCompilerActor<TsTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, tsHost.createTestConfig(host, tsHost.options.parse(rawOptions)))
);

export type { TsTestWorkerConfig };
