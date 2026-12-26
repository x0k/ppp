import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { JsTestWorkerConfig } from 'javascript-runtime';

import { jsHost } from './host';

startTestCompilerActor<JsTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, jsHost.createTestConfig(host, jsHost.options.parse(rawOptions)))
);

export type { JsTestWorkerConfig };
