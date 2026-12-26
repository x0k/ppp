import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/java/test-worker.ts?worker';

import type { JavaTestWorkerConfig } from 'java-runtime';

import type { Input, Output } from '../../tests-data';
import type { PaymentSystemType } from '../../reference';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { javaTestCompilerFactory, util }: JavaTestWorkerConfig) => {
		const JAVA_PAYMENT_SYSTEM_TYPES: Record<PaymentSystemType, string> = {
			paypal: 'PAY_PAL',
			webmoney: 'WEB_MONEY',
			'cat-bank': 'CAT_BANK'
		};
		return javaTestCompilerFactory.create(ctx, {
			classDefinitions: `static native String getSystemType();
  static native int getBase();
  static native int getAmount();
  static native void saveResult(int result);`,
			mainMethodBody: `saveResult(Solution.payment(
      SystemType.valueOf(getSystemType()),
      getBase(),
      getAmount()
    ));`,
			nativesFactory: (input, save) => ({
				'getSystemType()Ljava/lang/String;': (t: {
					getBsCl(): Parameters<typeof util.initString>[0];
				}) => util.initString(t.getBsCl(), JAVA_PAYMENT_SYSTEM_TYPES[input.paymentSystem]),
				'getBase()I': () => input.base,
				'getAmount()I': () => input.amount,
				'saveResult(I)V': (_: never, result: number) => save(result)
			})
		});
	}
);
