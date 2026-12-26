import type { EmptyOptions } from 'libs/compiler';
import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/lua/test-worker.ts?worker';

// Only type imports are allowed

import type { LuaTestWorkerConfig } from '#lib/runtime/lua/test-worker.ts';

import type { Input, Output } from '../../tests-data';
import type { PaymentSystemType } from '../../reference';

export const factory: RemoteTestCompilerFactory<EmptyOptions, Input, Output> =
	makeRemoteTestCompilerFactory(Worker, (ctx, { luaTestCompilerFactory }: LuaTestWorkerConfig) => {
		const LUA_PAYMENT_SYSTEM_TYPES: Record<PaymentSystemType, string> = {
			paypal: "'paypal'",
			webmoney: "'webmoney'",
			'cat-bank': "'cat-bank'"
		};
		return luaTestCompilerFactory.create(
			ctx,
			({ paymentSystem, amount, base }) =>
				`output_content = payment(${LUA_PAYMENT_SYSTEM_TYPES[paymentSystem]}, ${base}, ${amount})`,
			(result) => {
				const r = Number(result);
				if (isNaN(r)) {
					throw new Error(`Invalid result type: ${result}, expected number`);
				}
				return r;
			}
		);
	});
