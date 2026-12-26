import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { JavaTestWorkerConfig } from 'java-runtime';

import { javaHost } from './host';

startTestCompilerActor<JavaTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, javaHost.createTestConfig(host, javaHost.options.parse(rawOptions)))
);

export type { JavaTestWorkerConfig };
