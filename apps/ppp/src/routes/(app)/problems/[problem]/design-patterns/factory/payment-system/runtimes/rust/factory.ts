import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/rust/test-worker.ts?worker';

import type { RustTestWorkerConfig } from 'rust-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { rustTestCompilerFactory }: RustTestWorkerConfig) => {
		return rustTestCompilerFactory.create<Input, Output>(ctx, {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
	}
);
