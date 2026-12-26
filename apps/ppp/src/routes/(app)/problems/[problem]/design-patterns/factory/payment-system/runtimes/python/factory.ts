import type { EmptyOptions } from 'libs/compiler';
import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/python/test-worker.ts?worker';

// Only type imports are allowed

import type { PythonTestWorkerConfig } from '#lib/runtime/python/test-worker.ts';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<EmptyOptions, Input, Output> =
	makeRemoteTestCompilerFactory(
		Worker,
		(ctx, { pythonTestCompilerFactory }: PythonTestWorkerConfig) =>
			pythonTestCompilerFactory.create(
				ctx,
				({ paymentSystem, amount, base }) => `payment("${paymentSystem}", ${base}, ${amount})`
			)
	);
