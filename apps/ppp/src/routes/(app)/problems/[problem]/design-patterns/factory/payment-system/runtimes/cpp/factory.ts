import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/cpp/test-worker.ts?worker';

import type { CppTestWorkerConfig } from 'cpp-runtime';

import type { Input, Output } from '../../tests-data';
import type { PaymentSystemType } from '../../reference';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { cppTestCompilerFactory }: CppTestWorkerConfig) => {
		const CPP_PAYMENT_SYSTEM_TYPES: Record<PaymentSystemType, number> = {
			paypal: 0,
			webmoney: 1,
			'cat-bank': 2
		};
		return cppTestCompilerFactory.create<Input, Output>(ctx, {
			functionName: 'Solution::payment',
			getArguments: ({ paymentSystem, base, amount }) => [
				CPP_PAYMENT_SYSTEM_TYPES[paymentSystem],
				base,
				amount
			]
		});
	}
);
