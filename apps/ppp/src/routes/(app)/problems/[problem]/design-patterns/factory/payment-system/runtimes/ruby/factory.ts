import type { EmptyOptions } from 'libs/compiler';
import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/ruby/test-worker.ts?worker';

// Only type imports are allowed

import type { RubyTestWorkerConfig } from '#lib/runtime/ruby/test-worker.ts';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<EmptyOptions, Input, Output> =
	makeRemoteTestCompilerFactory(Worker, (ctx, { rubyTestCompilerFactory }: RubyTestWorkerConfig) =>
		rubyTestCompilerFactory.create(
			ctx,
			({ paymentSystem, base, amount }) => `payment("${paymentSystem}", ${base}, ${amount})`
		)
	);
