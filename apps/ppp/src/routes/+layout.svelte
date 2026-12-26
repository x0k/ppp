<script lang="ts">
	import { resolve } from '$app/paths';
	import { locales, localizeHref } from '#lib/paraglide/runtime.js';
	import favicon from '#lib/assets/favicon.svg';
	// import scriptUrl from '#lib/assets/enable-threads.js?url';
	import { page } from '$app/state';
	import { TITLE } from '#lib/routes.ts';
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{TITLE}</title>
	<!-- <script src={scriptUrl}></script> -->
	<script
		data-goatcounter="https://ppp.counter.x0k.dev/count"
		async
		src="https://ppp.counter.x0k.dev/count.js"
	></script>
</svelte:head>

<div style="display:none">
	{#each locales as locale (locale)}
		<a
			href={localizeHref(
				page.route.id === '/(app)/problems/[problem]'
					? resolve('/(app)/problems/[problem]', { problem: page.params.problem! })
					: page.route.id === '/(app)/problems'
						? resolve('/(app)/problems')
						: page.route.id === '/(app)/editor'
							? resolve('/(app)/editor')
							: resolve('/(app)'),
				{ locale }
			)}
		>
			{locale}
		</a>
	{/each}
</div>

{@render children()}
