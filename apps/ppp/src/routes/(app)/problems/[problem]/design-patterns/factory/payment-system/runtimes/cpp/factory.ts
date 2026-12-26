import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/cpp/test-worker.ts?worker';

import type { CppTestWorkerConfig } from 'cpp-runtime';

import type { Input, Output } from '../../tests-data';
import type { PaymentSystemType } from '../../reference';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { cppTestCompilerFactory }: CppTestWorkerConfig) => {
		const CPP_PAYMENT_SYSTEM_TYPES: Record<PaymentSystemType, string> = {
			paypal: 'SystemType::PayPal',
			webmoney: 'SystemType::WebMoney',
			'cat-bank': 'SystemType::CatBank'
		};
		return cppTestCompilerFactory.create(
			ctx,
			({ paymentSystem, amount, base }) =>
				`output_content = std::to_string(Solution::payment(${CPP_PAYMENT_SYSTEM_TYPES[paymentSystem]}, ${base}, ${amount}));`,
			(result) => {
				const r = parseInt(result, 10);
				if (isNaN(r)) {
					throw new Error(`Invalid result type: ${result}, expected number`);
				}
				return r;
			}
		);
	}
);
