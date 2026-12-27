import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/ruby/test-worker.ts?worker';

import type { RubyTestWorkerConfig } from 'ruby-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { rubyTestCompilerFactory }: RubyTestWorkerConfig) =>
		rubyTestCompilerFactory.create<Input, Output>(ctx, {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		})
);
