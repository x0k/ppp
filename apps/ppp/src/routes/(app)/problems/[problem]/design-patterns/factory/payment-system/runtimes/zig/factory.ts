import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/zig/test-worker.ts?worker';

import type { ZigTestWorkerConfig } from 'zig-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { zigTestCompilerFactory }: ZigTestWorkerConfig) => {
		return zigTestCompilerFactory.create<Input, Output>(ctx, {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
	}
);
