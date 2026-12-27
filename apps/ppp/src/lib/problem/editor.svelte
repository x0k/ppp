<script lang="ts" generics="Input, Output">
	import { untrack, type Snippet } from 'svelte';
	import { innerWidth, innerHeight } from 'svelte/reactivity/window';
	import { editor } from 'monaco-editor';
	import { stringifyError } from 'libs/error';
	import { createLogger } from 'libs/logger';
	import {
		CanceledError,
		createContext,
		createRecoverableContext,
		withCancel,
		withTimeout
	} from 'libs/context';
	import { runTests, type TestCase, type TestCompiler } from 'libs/testing';
	import type { ReadableStreamOfBytes } from 'libs/io';
	import LucideInfo from '~icons/lucide/info';
	import LucideCircleX from '~icons/lucide/circle-x';
	import LucideCircleCheck from '~icons/lucide/circle-check';
	import LucideCircleDashed from '~icons/lucide/circle-dashed';
	import LucideChevronLeft from '~icons/lucide/chevron-left';
	import LucideChevronRight from '~icons/lucide/chevron-right';
	import LucideShuffle from '~icons/lucide/shuffle';
	import LucideRotateCcw from '~icons/lucide/rotate-ccw';

	import { debouncedSave, immediateSave } from '#lib/sync-storage.svelte.ts';
	import { createQuery } from '#lib/task.svelte.ts';
	import { LANGUAGES, LANGUAGE_TITLE, LANGUAGE_ICONS, type Language } from '#lib/language.ts';
	import { EditorPanelTab } from '#lib/editor-panel-tab.ts';
	import { MONACO_LANGUAGE_ID } from '#lib/monaco.ts';
	import { createSyncStorage } from '#lib/storage.ts';
	import { DESCRIPTIONS } from '#lib/runtime/test-descriptions.ts';
	import CompilerOptionsSettings from '#lib/runtime/compiler-options.svelte';
	import { createCompilerOptionsState } from '#lib/runtime/compiler-options-state.svelte.ts';
	import { createRuntimeLoadingState } from '#lib/runtime/runtime-loading.svelte.ts';
	import Logo from '#lib/components/logo.svelte';
	import Dropdown from '#lib/components/dropdown.svelte';
	import ResizablePanel from '#lib/components/resizable-panel.svelte';
	import {
		Editor,
		VimStatus,
		RunButton,
		createTerminal,
		EditorContext,
		setEditorContext,
		type ProcessStatus,
		createReadableStream,
		createLineInputMode,
		INPUT_MODS,
		InputMode,
		createRawInputMode
	} from '#lib/components/editor/index.ts';
	import {
		Panel,
		PanelToggle,
		Tab,
		Tabs,
		TerminalTab,
		TabContent
	} from '#lib/components/editor/panel/index.ts';
	import { CheckBox, Number, Select } from '#lib/components/editor/controls/index.ts';
	import RuntimeDownloadConfirmation from '#lib/components/editor/runtime-download-confirmation.svelte';
	import { resolve } from '$app/paths';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import EditorProvider from '#lib/editor-provider.svelte';

	import {
		type ProblemRuntimes,
		ProblemCategory,
		EDITOR_MIN_WIDTH,
		DESCRIPTION_PANEL_MIN_WIDTH,
		DESCRIPTION_PANEL_FLIP_POINT,
		PROBLEM_CATEGORY_TO_LABEL
	} from './model';

	interface Props<I, O> {
		problemCategory: ProblemCategory;
		contentId: string;
		testCases: TestCase<I, O>[];
		runtimes: ProblemRuntimes<I, O>;
		children: Snippet;
	}

	const { problemCategory, contentId, testCases, runtimes, children }: Props<Input, Output> =
		$props();

	const languages = LANGUAGES.filter((l) => runtimes[l] !== undefined);
	if (languages.length === 0) {
		throw new Error('No test runner factories provided');
	}
	const defaultLang = languages[0];
	const langStorage = createSyncStorage(localStorage, 'test-editor-lang', defaultLang);
	const initialLang = langStorage.load();
	let lang = $derived(runtimes[initialLang] ? initialLang : defaultLang);
	immediateSave(langStorage, () => lang);

	function getRuntimeLoader(language: Language) {
		const loader = runtimes[language];
		if (!loader) {
			throw new Error(`No runtime provided for language: ${language}`);
		}
		return loader;
	}

	const compilerOptionsState = createCompilerOptionsState(
		sessionStorage,
		`test-editor-compiler-options-${untrack(() => contentId)}`
	);
	$effect(() => {
		compilerOptionsState.save(lang);
	});

	const model = editor.createModel('');

	const editorWidthStorage = createSyncStorage(
		localStorage,
		'test-editor-width',
		Math.round((innerWidth.current! / 3) * 2)
	);
	let editorWidth = $state(editorWidthStorage.load());
	debouncedSave(editorWidthStorage, () => editorWidth, 300);
	function normalizeWidth(width: number) {
		const windowWidth = innerWidth.current!;
		const newEditorWidth = Math.max(EDITOR_MIN_WIDTH, Math.min(windowWidth, width));
		const diff = windowWidth - newEditorWidth;
		if (windowWidth < DESCRIPTION_PANEL_MIN_WIDTH) {
			return newEditorWidth;
		}
		if (diff < DESCRIPTION_PANEL_FLIP_POINT) {
			return windowWidth;
		}
		if (diff < DESCRIPTION_PANEL_MIN_WIDTH) {
			return windowWidth - DESCRIPTION_PANEL_MIN_WIDTH;
		}
		return newEditorWidth;
	}
	let lastWindowWidth = innerWidth.current!;
	$effect(() => {
		const newWidth = innerWidth.current!;
		untrack(() => {
			editorWidth = normalizeWidth(editorWidth + newWidth - lastWindowWidth);
		});
		lastWindowWidth = newWidth;
	});

	const panelHeightStorage = createSyncStorage(
		localStorage,
		'test-editor-panel-height',
		Math.round(innerHeight.current! / 3)
	);
	let panelHeight = $state(panelHeightStorage.load());
	debouncedSave(panelHeightStorage, () => panelHeight, 300);

	const vimStateStorage = createSyncStorage(localStorage, 'test-editor-vim-state', false);
	let vimState = $state(vimStateStorage.load());
	immediateSave(vimStateStorage, () => vimState);

	const executionTimeoutStorage = createSyncStorage(
		localStorage,
		'test-editor-execution-timeout',
		60000
	);
	let executionTimeout = $state(executionTimeoutStorage.load());
	debouncedSave(executionTimeoutStorage, () => executionTimeout, 100);

	const inputModeStorage = createSyncStorage(
		localStorage,
		'test-editor-input-mode',
		InputMode.Line
	);
	let inputMode = $state(inputModeStorage.load());
	immediateSave(inputModeStorage, () => inputMode);

	const { terminal, fitAddon } = createTerminal();
	let lastInput: ReadableStreamOfBytes | undefined;
	const input = $derived.by(() => {
		lastInput?.cancel();
		return (lastInput = createReadableStream(terminal).pipeThrough(
			(inputMode === InputMode.Line ? createLineInputMode : createRawInputMode)(terminal)
		));
	});
	const terminalLogger = createLogger(terminal);
	const runtimeLoading = createRuntimeLoadingState();

	interface LoadedRuntime {
		language: Language;
		code: string;
	}
	const runtimeQuery = createQuery<[Language], LoadedRuntime>({
		deps: () => [lang],
		execute: async (_signal, language) => ({
			language,
			code: await getRuntimeLoader(language).loadCode()
		}),
		onFailure(failure) {
			if (failure.reason === 'aborted') {
				return;
			}
			const error =
				failure.reason === 'error'
					? failure.error
					: new Error(`Runtime loading failed: ${failure.reason}`);
			console.error(error);
			terminalLogger.error(stringifyError(error));
		}
	});
	const loadedRuntime = $derived(
		runtimeQuery.current?.language === lang ? runtimeQuery.current : null
	);
	const runtimeReady = $derived(loadedRuntime !== null);

	$effect(() => {
		if (!loadedRuntime) {
			return;
		}
		const { language, code } = loadedRuntime;
		const contentStorage = createSyncStorage(
			sessionStorage,
			`test-editor-content-${contentId}-${language}`,
			code
		);
		model.setValue(contentStorage.load());
		editor.setModelLanguage(model, MONACO_LANGUAGE_ID[language]);

		let saveCallbackId: NodeJS.Timeout;
		const disposable = model.onDidChangeContent(() => {
			clearTimeout(saveCallbackId);
			saveCallbackId = setTimeout(() => {
				contentStorage.save(model.getValue());
			}, 1000);
		});

		return () => {
			clearTimeout(saveCallbackId);
			disposable.dispose();
		};
	});

	const editorContext = new EditorContext(model, terminal, fitAddon);
	setEditorContext(editorContext);

	let status = $state<ProcessStatus>('stopped');
	let lastTestId = $state(-1);
	let testCompiler: TestCompiler<Input, Output> | null = null;
	const compilerCtx = createRecoverableContext(() => {
		testCompiler = null;
		lastTestId = -1;
		return withCancel(createContext());
	});
	$effect(() => () => compilerCtx[Symbol.dispose]());
	$effect(() => () => runtimeLoading.reset());
	$effect(() => {
		inputMode;
		compilerOptionsState.values[lang];
		runtimes[lang];
		compilerCtx.cancel();
		runtimeLoading.reset();
		status = 'stopped';
	});
	const programCtx = createRecoverableContext(() => withCancel(compilerCtx.ref));
	$effect(() => () => programCtx[Symbol.dispose]());

	async function handleRun() {
		if (status === 'running') {
			compilerCtx.cancel();
			runtimeLoading.reset();
			return;
		}
		const currentLang = lang;
		const compilerContext = compilerCtx.ref;
		const programCtxWithTimeout = withTimeout(programCtx.ref, executionTimeout);
		status = 'running';
		terminal.reset();
		try {
			if (testCompiler === null) {
				const loadedCompiler = await runtimeLoading.withLoading(currentLang, async () => {
					const testCompilerFactory = await getRuntimeLoader(currentLang).loadFactory();
					if (compilerContext.signal.aborted) {
						return null;
					}
					return await testCompilerFactory(
						compilerContext,
						{ input, output: terminal },
						JSON.stringify(compilerOptionsState.snapshot(currentLang))
					);
				});
				if (loadedCompiler === undefined || loadedCompiler === null) {
					return;
				}
				testCompiler = loadedCompiler;
			}
			const testProgram = await testCompiler.compile(programCtxWithTimeout, [
				{
					filename: 'main',
					content: model.getValue()
				}
			]);
			lastTestId = await runTests(programCtxWithTimeout, terminalLogger, testProgram, testCases);
		} catch (err) {
			if (err instanceof CanceledError) {
				return;
			}
			console.error(err);
			terminalLogger.error(stringifyError(err));
		} finally {
			programCtx.cancel();
			status = 'stopped';
		}
	}

	function handleReset() {
		if (!loadedRuntime) {
			return;
		}
		model.setValue(loadedRuntime.code);
		editorContext.editor?.focus();
	}

	let descriptionDialogElement: HTMLDialogElement;
	let describedLanguage = $state(defaultLang);
	let Description = $derived(DESCRIPTIONS[describedLanguage]);
</script>

<div class="flex h-screen">
	<div class="h-full overflow-auto" style="width: {innerWidth.current! - editorWidth}px">
		<div class="p-6">
			<div class="mb-8 flex items-center gap-3">
				<Logo />
				<div class="breadcrumbs">
					<ul>
						<li class="min-w-0">
							<a class="block truncate capitalize" href={localizeHref(resolve('/(app)/problems'))}>
								{PROBLEM_CATEGORY_TO_LABEL[problemCategory]()}
							</a>
						</li>
					</ul>
				</div>
				<div class="join ml-auto rounded">
					<button class="btn join-item btn-ghost btn-lg"><LucideChevronLeft /></button>
					<button class="btn join-item btn-ghost btn-lg"><LucideChevronRight /></button>
					<button class="btn join-item btn-ghost btn-lg"><LucideShuffle /></button>
					<button
						onclick={handleReset}
						disabled={!runtimeReady}
						class="btn join-item btn-ghost btn-lg"
					>
						<LucideRotateCcw />
					</button>
				</div>
			</div>
			<div class="prose prose-lg max-w-none">
				{@render children()}
			</div>
		</div>
	</div>
	<ResizablePanel
		normalizeSize={normalizeWidth}
		class="relative flex min-w-0 grow flex-col overflow-hidden"
		bind:size={editorWidth}
	>
		<EditorProvider>
			<Editor width={editorWidth} height={innerHeight.current! - panelHeight} />
		</EditorProvider>
		<Panel bind:height={panelHeight} maxHeight={innerHeight.current!}>
			<div class="flex flex-wrap items-center gap-1 p-0.5">
				<RunButton {status} disabled={!runtimeReady} onClick={handleRun} />
				<Tabs>
					<Tab tab={EditorPanelTab.Output} />
					<Tab tab={EditorPanelTab.Tests}>
						{#snippet append()}
							<div
								class={[
									'badge rounded-xs',
									lastTestId < 0 && 'hidden',
									lastTestId < testCases.length && lastTestId >= 0 && 'badge-error',
									lastTestId === testCases.length && 'badge-success'
								]}
							>
								{lastTestId}/{testCases.length}
							</div>
						{/snippet}
					</Tab>
					<Tab tab={EditorPanelTab.Settings} />
				</Tabs>
				<div class="grow"></div>
				<VimStatus bind:vimState />
				<Dropdown bind:value={lang} options={languages}>
					{#snippet preLabel(lang)}
						{const Icon = $derived(LANGUAGE_ICONS[lang])}
						<Icon />
					{/snippet}
					{#snippet label(lang)}
						{LANGUAGE_TITLE[lang]}
					{/snippet}
					{#snippet postLabel(lang)}
						<LucideInfo
							onclick={(e) => {
								describedLanguage = lang;
								e.stopPropagation();
								descriptionDialogElement.showModal();
							}}
							class="invisible group-hover:visible"
						/>
					{/snippet}
				</Dropdown>
				<PanelToggle bind:panelHeight maxPanelHeight={innerHeight.current!} />
			</div>
			<div class="flex grow flex-col overflow-hidden">
				<TerminalTab width={innerWidth.current!} height={panelHeight} class="mt-4 ml-4 grow" />
				<TabContent tab={EditorPanelTab.Tests}>
					<div class="flex flex-col gap-4 overflow-auto p-4">
						{#each testCases as testCase, i (i)}
							<div>
								<div class="flex items-center gap-2 pb-2">
									{#if lastTestId === i}
										<LucideCircleX class="text-error" />
									{:else if i < lastTestId}
										<LucideCircleCheck class="text-success" />
									{:else}
										<LucideCircleDashed />
									{/if}
									Case {i + 1}
								</div>
								<pre class="rounded bg-base-100 p-2"><code
										>{JSON.stringify(testCase.input, null, 2)}</code
									></pre>
							</div>
						{/each}
					</div>
				</TabContent>
				<TabContent tab={EditorPanelTab.Settings}>
					<div class="flex flex-col gap-4 overflow-auto p-4">
						<CheckBox title={m.vim_mode()} bind:value={vimState} />
						<Number
							title={m.execution_timeout()}
							alt={m.execution_timeout_description()}
							bind:value={executionTimeout}
						/>
						<Select bind:value={inputMode} title={m.input_mode()} options={INPUT_MODS} />
						{#key lang}
							<CompilerOptionsSettings
								language={lang}
								bind:value={compilerOptionsState.values[lang]}
							/>
						{/key}
					</div>
				</TabContent>
			</div>
		</Panel>
	</ResizablePanel>
</div>

<dialog bind:this={descriptionDialogElement} class="modal" onclick={(e) => e.stopPropagation()}>
	<div class="modal-box w-full max-w-2xl">
		<form method="dialog">
			<button class="btn absolute top-2 right-2 btn-circle btn-ghost btn-sm">✕</button>
		</form>
		<h3 class="text-lg font-bold">{LANGUAGE_TITLE[describedLanguage]}</h3>
		<div class="flex flex-col items-start gap-2 py-4">
			<Description />
		</div>
	</div>
	<form method="dialog" class="modal-backdrop">
		<button>close</button>
	</form>
</dialog>

<RuntimeDownloadConfirmation
	confirmation={runtimeLoading.confirmation}
	onContinue={() => runtimeLoading.approve()}
	onCancel={() => runtimeLoading.cancel()}
/>
