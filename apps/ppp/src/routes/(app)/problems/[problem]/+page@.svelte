<script lang="ts" module>
	const problems = import.meta.glob<Problem<unknown, unknown>>('./**/problem.ts', {
		import: 'default'
	});
</script>

<script lang="ts">
	import { resolve } from '$app/paths';
	import { deLocalizeHref, localizeHref } from '#lib/paraglide/runtime.js';
	import { Content, type Problem } from '#lib/problem/index.ts';
	import Editor from '#lib/problem/editor.svelte';
	import { m } from '#lib/paraglide/messages.js';

	import { page } from '$app/state';

	const key = $derived(
		Object.keys(problems).find((p) => p.endsWith(`${page.params.problem}/problem.ts`))
	);
</script>

{#if key}
	{#await problems[key]() then p}
		<Editor
			contentId={deLocalizeHref(location.pathname)}
			problemCategory={p.meta.category}
			testCases={p.testCases}
			runtimes={p.runtimes}
		>
			<Content meta={p.meta} content={p.content} />
		</Editor>
	{/await}
{:else}
	<div class="flex h-screen flex-col items-center justify-center gap-4">
		<p>{m.problem_name_not_found({ name: page.params.problem! })}</p>
		<a class="btn" href={localizeHref(resolve('/(app)/problems'))}>{m.back_to_problems()}</a>
	</div>
{/if}
