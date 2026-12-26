import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/php/test-worker.ts?worker';

import type { PhpTestWorkerConfig } from 'php-runtime';

import type { Input, Output } from '../../tests-data';
import type { PaymentSystemType } from '../../reference';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { phpTestCompilerFactory }: PhpTestWorkerConfig) => {
		const PHP_PAYMENT_SYSTEM_TYPES: Record<PaymentSystemType, string> = {
			paypal: 'PaymentSystemType::PAYPAL',
			webmoney: 'PaymentSystemType::WEBMONEY',
			'cat-bank': 'PaymentSystemType::CAT_BANK'
		};
		return phpTestCompilerFactory.create(
			ctx,
			({ paymentSystem, base, amount }) =>
				`payment(${PHP_PAYMENT_SYSTEM_TYPES[paymentSystem]}, ${base}, ${amount})`
		);
	}
);
