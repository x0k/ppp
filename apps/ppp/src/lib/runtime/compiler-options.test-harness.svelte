<script lang="ts" generics="L extends Language">
	import { untrack } from 'svelte';

	import type { Language } from '#lib/language.ts';

	import CompilerOptionsSettings from './compiler-options.svelte';
	import type { CompilerOptionsByLanguage } from './compiler-options.ts';

	interface Props {
		language: L;
		initialValue: CompilerOptionsByLanguage[L];
	}

	let { language, initialValue }: Props = $props();
	let value = $state(untrack(() => initialValue)) as CompilerOptionsByLanguage[L];
</script>

<CompilerOptionsSettings {language} bind:value />
<pre data-testid="value">{JSON.stringify(value)}</pre>
