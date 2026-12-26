import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createDotnetHost } from '../dist/index.js';
import { optionsSchema, type DotnetOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies DotnetOptions;

const MINIMAL_LIBS = [
	'Humanizer.dll',
	'Microsoft.Bcl.AsyncInterfaces.dll',
	'Microsoft.CSharp.dll',
	'System.AppContext.dll',
	'System.Buffers.dll',
	'System.Collections.Concurrent.dll',
	'System.Collections.Immutable.dll',
	'System.Collections.NonGeneric.dll',
	'System.Collections.Specialized.dll',
	'System.Collections.dll',
	'System.Console.dll',
	'System.Core.dll',
	'System.Diagnostics.Debug.dll',
	'System.Globalization.Calendars.dll',
	'System.Globalization.Extensions.dll',
	'System.Globalization.dll',
	'System.IO.FileSystem.dll',
	'System.IO.UnmanagedMemoryStream.dll',
	'System.IO.dll',
	'System.Linq.Expressions.dll',
	'System.Linq.Parallel.dll',
	'System.Linq.Queryable.dll',
	'System.Linq.dll',
	'System.Memory.dll',
	'System.Net.Http.Json.dll',
	'System.Net.Http.dll',
	'System.Net.HttpListener.dll',
	'System.Net.NameResolution.dll',
	'System.Net.NetworkInformation.dll',
	'System.Net.Primitives.dll',
	'System.Net.Requests.dll',
	'System.Net.Sockets.dll',
	'System.Net.WebClient.dll',
	'System.Net.WebHeaderCollection.dll',
	'System.Net.dll',
	'System.Numerics.Vectors.dll',
	'System.Numerics.dll',
	'System.ObjectModel.dll',
	'System.Private.CoreLib.dll',
	'System.Private.Uri.dll',
	'System.Reflection.dll',
	'System.Resources.Reader.dll',
	'System.Resources.ResourceManager.dll',
	'System.Resources.Writer.dll',
	'System.Runtime.Extensions.dll',
	'System.Runtime.Handles.dll',
	'System.Runtime.InteropServices.RuntimeInformation.dll',
	'System.Runtime.InteropServices.dll',
	'System.Runtime.Serialization.Json.dll',
	'System.Runtime.dll',
	'System.Security.Principal.dll',
	'System.Security.SecureString.dll',
	'System.Security.dll',
	'System.Text.Encoding.Extensions.dll',
	'System.Text.Encoding.dll',
	'System.Text.Encodings.Web.dll',
	'System.Text.Json.dll',
	'System.Text.RegularExpressions.dll',
	'System.Threading.Tasks.Extensions.dll',
	'System.Threading.Tasks.Parallel.dll',
	'System.Threading.Tasks.dll',
	'System.Threading.Thread.dll',
	'System.Threading.ThreadPool.dll',
	'System.Threading.Timer.dll',
	'System.Threading.dll',
	'System.Transactions.dll',
	'System.ValueTuple.dll',
	'System.Web.HttpUtility.dll',
	'System.dll',
	'WebAssembly.dll',
	'mscorlib.dll',
	'netstandard.dll'
];

const EXTRA_LIBS = [
	'Microsoft.Extensions.Caching.Abstractions.dll',
	'Microsoft.Extensions.Configuration.Abstractions.dll',
	'Microsoft.Extensions.DependencyInjection.Abstractions.dll',
	'Microsoft.Extensions.Diagnostics.Abstractions.dll',
	'Microsoft.Extensions.FileProviders.Abstractions.dll',
	'Microsoft.Extensions.Hosting.Abstractions.dll',
	'Microsoft.Extensions.Logging.Abstractions.dll',
	'Microsoft.Extensions.Options.dll',
	'Microsoft.Extensions.Primitives.dll',
	'System.Linq.AsyncEnumerable.dll',
	'System.Net.ServerSentEvents.dll',
	'System.Threading.AccessControl.dll'
];

function toLibUrls(names: string[]): string[] {
	return names.map((name) => new URL(`/dist/lib/${name}`, globalThis.location.origin).href);
}

const host = createDotnetHost({
	dotnetUrl: new URL('/dist/compiler/dotnet.js', globalThis.location.origin).href,
	libs: {
		minimal: toLibUrls(MINIMAL_LIBS),
		all: toLibUrls([...MINIMAL_LIBS, ...EXTRA_LIBS])
	}
});

// dotnet.js binds console output when its module is first evaluated, so keep
// capture buffers shared across tests and reset them for each stream set.
const outChunks: Uint8Array[] = [];
const errChunks: Uint8Array[] = [];

function createStreams(input: string[] = []) {
	const encoder = new TextEncoder();
	const bytes = input.map((chunk) => encoder.encode(chunk));
	outChunks.length = 0;
	errChunks.length = 0;
	const decode = (chunks: Uint8Array[]) => {
		const total = chunks.reduce((size, chunk) => size + chunk.length, 0);
		const data = new Uint8Array(total);
		let offset = 0;
		for (const chunk of chunks) {
			data.set(chunk, offset);
			offset += chunk.length;
		}
		return new TextDecoder().decode(data);
	};
	return {
		streams: {
			in: {
				read() {
					return bytes.shift() ?? new Uint8Array();
				}
			},
			out: {
				write(data: Uint8Array) {
					outChunks.push(data.slice());
				}
			},
			err: {
				write(data: Uint8Array) {
					errChunks.push(data.slice());
				}
			}
		},
		output() {
			return decode(outChunks);
		},
		errorOutput() {
			return decode(errChunks);
		}
	};
}

const solutionCode = `public enum SystemType
{
  PayPal,
  WebMoney,
  CatBank
}

public class Solution
{
  public static int Payment(SystemType type, int baseAmount, int amount)
  {
    return type switch
    {
      SystemType.PayPal => baseAmount + amount,
      SystemType.WebMoney => baseAmount + 2 * amount,
      SystemType.CatBank => baseAmount * amount,
      _ => throw new System.Exception("Unknown payment type")
    };
  }
}
`;

describe('C# compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({
			libs: 'minimal',
			optimization: 'debug',
			allowUnsafe: false,
			checkOverflow: false,
			nullable: 'disable',
			warningsAsErrors: false
		});
		expect(
			v.parse(optionsSchema, {
				libs: 'all',
				optimization: 'release',
				allowUnsafe: true,
				checkOverflow: true,
				nullable: 'warnings',
				warningsAsErrors: true
			})
		).toEqual({
			libs: 'all',
			optimization: 'release',
			allowUnsafe: true,
			checkOverflow: true,
			nullable: 'warnings',
			warningsAsErrors: true
		});
		expect(() => v.parse(optionsSchema, { libs: 'extra' })).toThrow();
		expect(() => v.parse(optionsSchema, { optimization: 'fast' })).toThrow();
		expect(() => v.parse(optionsSchema, { nullable: 'strict' })).toThrow();
		expect(() => v.parse(optionsSchema, { allowUnsafe: 'yes' })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('C# runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'Program.cs',
				content: `using System;

public class Program
{
  public static void Main()
  {
    Console.WriteLine("Hello, World!");
  }
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
	}, 120_000);

	it('treats warnings as errors when enabled', async () => {
		const options = v.parse(optionsSchema, { warningsAsErrors: true });
		const { streams } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, options);
		await expect(
			compiler.compile(createContext(), [
				{
					filename: 'Program.cs',
					content: `using System;

public class Program
{
  public static void Main()
  {
#warning enabled by test
    Console.WriteLine("Hello, World!");
  }
}`
				}
			])
		).rejects.toThrow();
	}, 120_000);

	it('reads stdin across repeated line-mode runs', async () => {
		const { streams, output } = createStreams(['hello\n', '', 'world\n', '']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'Program.cs',
				content: `using System;

public class Program
{
  public static void Main()
  {
    Console.WriteLine("READY");
    Console.Out.Flush();
    string line = Console.ReadLine();
    Console.WriteLine("GOT:" + line);
  }
}`
			}
		]);
		await program.run(createContext());
		await program.run(createContext());
		expect(output()).toContain('READY');
		expect(output()).toContain('GOT:hello');
		expect(output()).toContain('GOT:world');
	}, 120_000);

	it('runs cases through the test compiler factory', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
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
		const compiler = await config.dotnetTestCompilerFactory.create(createContext(), {
			executionCode: config.makeExecutionCode({
				additionalDefinitions: definitions,
				executionCode
			})
		});
		const program = await compiler.compile(createContext(), [
			{ filename: 'Solution.cs', content: solutionCode }
		]);
		await expect(
			program.run(createContext(), { paymentSystem: 'paypal', base: 10, amount: 5 })
		).resolves.toBe(15);
		await expect(
			program.run(createContext(), { paymentSystem: 'cat-bank', base: 10, amount: 5 })
		).resolves.toBe(50);
	}, 180_000);
});
