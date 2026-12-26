import { createContext } from 'libs/context';
import type { JsonValue } from 'libs/json';
import { startTestCompilerActor } from 'libs/testing/actor';
import type { RubyTestWorkerConfig } from 'ruby-runtime';

import { rubyHost } from './host';

startTestCompilerActor<RubyTestWorkerConfig, JsonValue, JsonValue>(
	createContext(),
	(ctx, host, universalFactory, rawOptions) =>
		universalFactory(ctx, rubyHost.createTestConfig(host, rubyHost.options.parse(rawOptions)))
);

export type { RubyTestWorkerConfig };
