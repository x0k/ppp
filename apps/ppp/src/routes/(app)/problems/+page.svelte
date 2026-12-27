<script lang="ts">
	import { resolve } from '$app/paths';
	import { getLocale, localizeHref } from '#lib/paraglide/runtime.js';
	import type { ProblemMeta } from '#lib/problem/model.ts';

	const problems = import.meta.glob<ProblemMeta>('./\\[problem\\]/**/meta.ts', {
		eager: true,
		import: 'default'
	});

	const lang = getLocale();

	function getHref(path: string) {
		const problem = path.split('/').at(-2)!;
		return localizeHref(resolve('/(app)/problems/[problem]', { problem }));
	}
</script>

<div class="flex flex-col gap-2">
	{#each Object.entries(problems) as [path, p] (path)}
		<a class="btn btn-outline" href={getHref(path)}>{p.titles[lang]}</a>
	{/each}
</div>
