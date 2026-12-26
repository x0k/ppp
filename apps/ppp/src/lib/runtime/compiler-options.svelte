<script lang="ts" generics="L extends Language">
	import { onDestroy, untrack } from 'svelte';
	import { Content, Form, createForm, setFormContext } from '@sjsf/form';
	import type { DeepPartial } from '@sjsf/form/lib/types';
	import { adapt } from '@sjsf/valibot-validator';
	import { theme } from '@sjsf/daisyui5-theme';
	import { translation } from '@sjsf/form/translations/en';
	import { resolver } from '@sjsf/form/resolvers/compat';
	import { createFormMerger } from '@sjsf/form/mergers/modern';
	import { createFormIdBuilder } from '@sjsf/form/id-builders/modern';
	import '@sjsf/form/fields/extra/enum-include';

	import type { Language } from '#lib/language.ts';
	import { m } from '#lib/paraglide/messages.js';

	import { COMPILER_OPTIONS, type CompilerOptionsByLanguage } from './compiler-options.ts';

	interface Props<L extends Language> {
		language: L;
		value: CompilerOptionsByLanguage[L];
	}

	let { language, value = $bindable() }: Props<L> = $props();

	const { schema, uiSchema } = untrack(() => COMPILER_OPTIONS[language]);

	const form = createForm<CompilerOptionsByLanguage[L]>({
		...adapt(schema),
		theme,
		translation,
		resolver,
		merger: createFormMerger,
		idBuilder: createFormIdBuilder,
		uiSchema: uiSchema(),
		get initialValue() {
			return untrack(() => $state.snapshot(value)) as DeepPartial<CompilerOptionsByLanguage[L]>;
		},
		onSubmit(nextValue) {
			value = nextValue;
		}
	});
	setFormContext(form);

	onDestroy(() => {
		form.submission.abort();
		form.fieldsValidation.abort();
	});
</script>

<Form>
	<Content />
	<div class="flex gap-2">
		<button class="btn btn-primary" type="submit">{m.save()}</button>
		<button class="btn" type="reset">{m.reset()}</button>
	</div>
</Form>
