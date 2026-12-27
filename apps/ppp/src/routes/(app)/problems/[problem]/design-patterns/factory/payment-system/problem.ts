import type { RemoteTestCompilerFactory } from 'libs/testing/actor';

import type { Problem } from '#lib/problem/model.ts';
import { createRuntimeLoaders } from '#lib/problem/runtime-loaders.ts';
import meta from './meta.ts';
import { type Input, type Output, testCases } from './tests-data';

const codeModules = import.meta.glob<string>('./*/code.*', {
	base: './runtimes',
	import: 'default',
	query: '?raw'
});

const factoryModules = import.meta.glob<{ factory: RemoteTestCompilerFactory<Input, Output> }>(
	'./*/factory.ts',
	{
		base: './runtimes'
	}
);

export default {
	meta,
	content: import.meta.glob<string>('./*.md', {
		base: './content',
		import: 'default',
		query: '?raw',
		eager: true
	}),
	runtimes: createRuntimeLoaders<Input, Output>(codeModules, factoryModules),
	testCases
} satisfies Problem<Input, Output>;
