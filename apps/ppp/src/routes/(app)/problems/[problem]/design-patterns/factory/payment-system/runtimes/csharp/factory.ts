import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/dotnet/test-worker.ts?worker';

import type { DotnetTestWorkerConfig } from 'dotnet-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { dotnetTestCompilerFactory }: DotnetTestWorkerConfig) =>
		dotnetTestCompilerFactory.create<Input, Output>(ctx, {
			typeFullName: 'Solution',
			methodName: 'Payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		})
);
