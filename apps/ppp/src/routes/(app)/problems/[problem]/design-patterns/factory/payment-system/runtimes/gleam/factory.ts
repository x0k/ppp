import { makeRemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/gleam/test-worker.ts?worker';

// Only type imports are allowed

import type { RemoteCompilerFactoryOptions } from 'libs/compiler/actor';
import type { TestCompilerFactory } from 'libs/testing';
import type { CustomType } from 'gleam-runtime/stdlib/gleam.mjs';

import type { GleamTestWorkerConfig } from '#lib/runtime/gleam/test-worker.ts';

import type { PaymentSystemType } from '../../reference';
import type { Input, Output } from '../../tests-data';

interface TestingModule {
	PayPal: new () => CustomType;
	WebMoney: new () => CustomType;
	CatBank: new () => CustomType;
	payment(type: CustomType, base: number, amount: number): number;
}

export const factory: TestCompilerFactory<RemoteCompilerFactoryOptions, Input, Output> =
	makeRemoteTestCompilerFactory(
		Worker,
		(ctx, { gleamTestCompilerFactory }: GleamTestWorkerConfig) =>
			gleamTestCompilerFactory.create(ctx, async (m: TestingModule, input) => {
				const systems: Record<PaymentSystemType, CustomType> = {
					'cat-bank': new m.CatBank(),
					paypal: new m.PayPal(),
					webmoney: new m.WebMoney()
				};
				return m.payment(systems[input.paymentSystem], input.base, input.amount);
			})
	);
