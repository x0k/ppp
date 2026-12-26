import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { GoTestWorkerConfig } from 'go-runtime';

import { goHost } from './host';

startTestCompilerActor<GoTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, goHost.createTestConfig(host, goHost.options.parse(rawOptions)))
);

export type { GoTestWorkerConfig };
