import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { ZigTestWorkerConfig } from 'zig-runtime';

import { zigHost } from './host';

startTestCompilerActor<ZigTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, zigHost.createTestConfig(host, zigHost.options.parse(rawOptions)))
);

export type { ZigTestWorkerConfig };
