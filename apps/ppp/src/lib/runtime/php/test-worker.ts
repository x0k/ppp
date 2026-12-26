import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { PhpTestWorkerConfig } from 'php-runtime';

import { phpHost } from './host';

startTestCompilerActor<PhpTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, phpHost.createTestConfig(host, phpHost.options.parse(rawOptions)))
);

export type { PhpTestWorkerConfig };
