import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { GleamTestWorkerConfig } from 'gleam-runtime';

import { gleamHost } from './host';

startTestCompilerActor<GleamTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, gleamHost.createTestConfig(host, gleamHost.options.parse(rawOptions)))
);

export type { GleamTestWorkerConfig };
