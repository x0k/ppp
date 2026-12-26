import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/ruby/test-worker.ts?worker';

import type { RubyTestWorkerConfig } from 'ruby-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { rubyTestCompilerFactory }: RubyTestWorkerConfig) =>
		rubyTestCompilerFactory.create(
			ctx,
			({ paymentSystem, base, amount }) => `payment("${paymentSystem}", ${base}, ${amount})`
		)
);
