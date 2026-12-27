import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/lua/test-worker.ts?worker';

import type { LuaTestWorkerConfig } from 'lua-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { luaTestCompilerFactory }: LuaTestWorkerConfig) =>
		luaTestCompilerFactory.create<Input, Output>(ctx, {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		})
);
