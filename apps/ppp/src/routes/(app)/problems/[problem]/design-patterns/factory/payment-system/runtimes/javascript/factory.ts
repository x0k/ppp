import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/javascript/test-worker.ts?worker';

import type { JsTestWorkerConfig } from 'javascript-runtime';

import type { Input, Output } from '../../tests-data';
import type { PaymentSystemType } from '../../reference';

interface TestingModule {
	payment(type: PaymentSystemType, base: number, amount: number): number;
}

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	async (_, { jsTestCompilerFactory }: JsTestWorkerConfig) =>
		jsTestCompilerFactory.create(async (m: TestingModule, input) =>
			m.payment(input.paymentSystem, input.base, input.amount)
		)
);
