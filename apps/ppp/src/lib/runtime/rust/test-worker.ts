import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { RustTestWorkerConfig } from 'rust-runtime';

import { rustHost } from './host';

startTestCompilerActor<RustTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, rustHost.createTestConfig(host, rustHost.options.parse(rawOptions)))
);

export type { RustTestWorkerConfig };
