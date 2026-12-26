import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/java/test-worker.ts?worker';

import type { JavaTestWorkerConfig } from 'java-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { javaTestCompilerFactory }: JavaTestWorkerConfig) =>
		javaTestCompilerFactory.create<Input, Output>(ctx, {
			className: 'Solution',
			methodName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		})
);
