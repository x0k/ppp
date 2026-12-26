import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { DotnetTestWorkerConfig } from 'dotnet-runtime';

import { dotnetHost } from './host';

startTestCompilerActor<DotnetTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, dotnetHost.createTestConfig(host, dotnetHost.options.parse(rawOptions)))
);

export type { DotnetTestWorkerConfig };
