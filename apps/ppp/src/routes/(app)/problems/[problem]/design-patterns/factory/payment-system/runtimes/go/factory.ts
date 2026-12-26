import type { EmptyOptions } from 'libs/compiler';
import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/go/test-worker.ts?worker';

// Only type imports are allowed

import type { GoTestWorkerConfig } from '#lib/runtime/go/test-worker.ts';

import type { Input, Output } from '../../tests-data';
import type { PaymentSystemType } from '../../reference';

export const factory: RemoteTestCompilerFactory<EmptyOptions, Input, Output> =
	makeRemoteTestCompilerFactory(Worker, (ctx, { goTestCompilerFactory }: GoTestWorkerConfig) => {
		const GO_PAYMENT_SYSTEM_TYPES: Record<PaymentSystemType, number> = {
			paypal: 0,
			webmoney: 1,
			'cat-bank': 2
		};
		return goTestCompilerFactory.create(
			ctx,
			({ paymentSystem, amount, base }) =>
				`solution.Payment(solution.SystemType(${GO_PAYMENT_SYSTEM_TYPES[paymentSystem]}), ${base}, ${amount})`
		);
	});
