import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { PythonTestWorkerConfig } from 'python-runtime';

import { pythonHost } from './host';

startTestCompilerActor<PythonTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, pythonHost.createTestConfig(host, pythonHost.options.parse(rawOptions)))
);

export type { PythonTestWorkerConfig };
