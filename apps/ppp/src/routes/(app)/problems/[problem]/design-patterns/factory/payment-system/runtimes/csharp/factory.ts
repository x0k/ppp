import { makeRemoteTestCompilerFactory, type RemoteTestCompilerFactory } from 'libs/testing/actor';

import Worker from '#lib/runtime/dotnet/test-worker.ts?worker';

import type { DotnetTestWorkerConfig } from 'dotnet-runtime';

import type { Input, Output } from '../../tests-data';

export const factory: RemoteTestCompilerFactory<Input, Output> = makeRemoteTestCompilerFactory(
	Worker,
	(ctx, { dotnetTestCompilerFactory, makeExecutionCode }: DotnetTestWorkerConfig) => {
		const definitions = `struct Args {
  [JsonPropertyName("base")]
  public int Base { get; set; }
  [JsonPropertyName("amount")]
  public int Amount { get; set; }

  [JsonPropertyName("paymentSystem")]
  public string SystemType { get; set; }
}`;
		const executionCode = `var args = JsonSerializer.Deserialize<Args>(jsonArguments);
var type = args.SystemType switch {
  "paypal" => SystemType.PayPal,
  "webmoney" => SystemType.WebMoney,
  "cat-bank" => SystemType.CatBank,
  _ => throw new System.Exception("Unknown payment type")
};
var result = Solution.Payment(type, args.Base, args.Amount);

`;
		return dotnetTestCompilerFactory.create(ctx, {
			executionCode: makeExecutionCode({
				additionalDefinitions: definitions,
				executionCode
			})
		});
	}
);
