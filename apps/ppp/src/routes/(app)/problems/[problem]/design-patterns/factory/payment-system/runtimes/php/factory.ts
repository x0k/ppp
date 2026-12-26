import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/php/test-worker.ts?worker';

import type { PhpTestWorkerConfig } from 'php-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { phpTestCompilerFactory }: PhpTestWorkerConfig) =>
		phpTestCompilerFactory.create<Input, Output>(ctx, {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		})
);
