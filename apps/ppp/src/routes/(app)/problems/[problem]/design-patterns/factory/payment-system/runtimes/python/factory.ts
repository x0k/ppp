import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/python/test-worker.ts?worker';

import type { PythonTestWorkerConfig } from 'python-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { pythonTestCompilerFactory }: PythonTestWorkerConfig) =>
		pythonTestCompilerFactory.create(
			ctx,
			({ paymentSystem, amount, base }) => `payment("${paymentSystem}", ${base}, ${amount})`
		)
);
