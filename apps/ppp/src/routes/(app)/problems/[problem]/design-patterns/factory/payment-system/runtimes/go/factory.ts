import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/go/test-worker.ts?worker';

import type { GoTestWorkerConfig } from 'go-runtime';

import type { Input, Output } from '../../tests-data';
import type { PaymentSystemType } from '../../reference';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { goTestCompilerFactory }: GoTestWorkerConfig) => {
		const GO_PAYMENT_SYSTEM_TYPES: Record<PaymentSystemType, number> = {
			paypal: 0,
			webmoney: 1,
			'cat-bank': 2
		};
		return goTestCompilerFactory.create<Input, Output>(ctx, {
			functionName: 'solution.Payment',
			getArguments: ({ paymentSystem, base, amount }) => [
				GO_PAYMENT_SYSTEM_TYPES[paymentSystem],
				base,
				amount
			]
		});
	}
);
