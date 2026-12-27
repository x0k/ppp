<script lang="ts">
	import { innerWidth, innerHeight } from 'svelte/reactivity/window';
	import { editor } from 'monaco-editor';
	import LucideGithub from '~icons/lucide/github';
	import LucideInfo from '~icons/lucide/info';

	import {
		CanceledError,
		createContext,
		createRecoverableContext,
		withCancel,
		withTimeout
	} from 'libs/context';
	import { createLogger } from 'libs/logger';
	import { stringifyError } from 'libs/error';
	import type { Compiler, Program } from 'libs/compiler';

	import { debouncedSave, immediateSave } from '#lib/sync-storage.svelte.ts';
	import { Language, LANGUAGE_TITLE, LANGUAGE_ICONS } from '#lib/language.ts';
	import { EditorPanelTab } from '#lib/editor-panel-tab.ts';
	import { createSyncStorage } from '#lib/storage.ts';
	import { MONACO_LANGUAGE_ID } from '#lib/monaco.ts';
	import { DESCRIPTIONS } from '#lib/runtime/descriptions.ts';
	import CompilerOptionsSettings from '#lib/runtime/compiler-options.svelte';
	import { createCompilerOptionsState } from '#lib/runtime/compiler-options-state.svelte.ts';
	import { createRuntimeLoadingState } from '#lib/runtime/runtime-loading.svelte.ts';
	import Dropdown from '#lib/components/dropdown.svelte';
	import {
		Editor,
		EditorContext,
		setEditorContext,
		VimStatus,
		createTerminal,
		RunButton,
		type ProcessStatus,
		createReadableStream,
		createLineInputMode,
		InputMode,
		INPUT_MODS,
		createRawInputMode
	} from '#lib/components/editor/index.ts';
	import {
		Panel,
		Tab,
		Tabs,
		TerminalTab,
		TabContent,
		PanelToggle
	} from '#lib/components/editor/panel/index.ts';
	import { CheckBox, Number, Select } from '#lib/components/editor/controls/index.ts';
	import RuntimeDownloadConfirmation from '#lib/components/editor/runtime-download-confirmation.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import EditorProvider from '#lib/editor-provider.svelte';

	import { RUNTIMES } from './runtimes';
	import type { ReadableStreamOfBytes } from 'libs/io';

	const languages = Object.keys(RUNTIMES).sort() as Language[];
	if (languages.length === 0) {
		throw new Error('No test runner factories provided');
	}
	const defaultLang = languages[0];
	const langStorage = createSyncStorage(localStorage, 'editor-lang', defaultLang);
	const initialLang = langStorage.load();
	let lang = $state(initialLang in RUNTIMES ? initialLang : defaultLang);
	immediateSave(langStorage, () => lang);
	let runtime = $derived(RUNTIMES[lang]);
	let contentStorage = $derived(
		createSyncStorage(sessionStorage, `editor-content-${lang}`, runtime.initialValue)
	);
	const compilerOptionsState = createCompilerOptionsState(localStorage, 'editor-compiler-options');
	$effect(() => {
		compilerOptionsState.save(lang);
	});

	const model = editor.createModel('');
	$effect(() => {
		model.setValue(contentStorage.load());
		editor.setModelLanguage(model, MONACO_LANGUAGE_ID[lang]);

		let saveCallbackId: NodeJS.Timeout;
		const disposable = model.onDidChangeContent(() => {
			clearTimeout(saveCallbackId);
			saveCallbackId = setTimeout(() => {
				contentStorage.save(model.getValue());
			}, 1000);
			return () => {
				clearTimeout(saveCallbackId);
			};
		});

		return () => {
			clearTimeout(saveCallbackId);
			disposable.dispose();
		};
	});

	const panelHeightStorage = createSyncStorage(
		localStorage,
		'editor-panel-height',
		Math.round(innerHeight.current! / 3)
	);
	let panelHeight = $state(panelHeightStorage.load());
	debouncedSave(panelHeightStorage, () => panelHeight, 300);

	const vimStateStorage = createSyncStorage(localStorage, 'editor-vim-state', false);
	let vimState = $state(vimStateStorage.load());
	immediateSave(vimStateStorage, () => vimState);

	const executionTimeoutStorage = createSyncStorage(
		localStorage,
		'editor-execution-timeout',
		60000
	);
	let executionTimeout = $state(executionTimeoutStorage.load());
	debouncedSave(executionTimeoutStorage, () => executionTimeout, 100);

	const inputModeStorage = createSyncStorage(localStorage, 'editor-input-mode', InputMode.Line);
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

	setEditorContext(new EditorContext(model, terminal, fitAddon));

	let compilerFactory = $derived(runtime.compilerFactory);
	let status = $state<ProcessStatus>('stopped');
	let compiler: Compiler<Program> | null = null;
	const compilerCtx = createRecoverableContext(() => {
		compiler = null;
		return withCancel(createContext());
	});
	$effect(() => () => compilerCtx[Symbol.dispose]());
	$effect(() => () => runtimeLoading.reset());
	$effect(() => {
		inputMode;
		compilerOptionsState.values[lang];
		compilerFactory;
		compilerCtx.cancel();
		runtimeLoading.reset();
		status = 'stopped';
	});
	const programCtx = createRecoverableContext(() => withCancel(compilerCtx.ref));
	$effect(() => () => programCtx[Symbol.dispose]());

	async function handleRun() {
		if (status === 'running') {
			// At the moment, programs do not know how to stop
			// So the only way to stop them is to kill the worker
			// But in the future we can use `programCtxWithCancel[1]` to stop programs normally
			compilerCtx.cancel();
			runtimeLoading.reset();
			return;
		}
		const programCtxWithTimeout = withTimeout(programCtx.ref, executionTimeout);
		status = 'running';
		terminal.reset();
		try {
			if (compiler === null) {
				const loadedCompiler = await runtimeLoading.withLoading(lang, () =>
					compilerFactory(
						compilerCtx.ref,
						{ input, output: terminal },
						JSON.stringify(compilerOptionsState.snapshot(lang))
					)
				);
				if (loadedCompiler === undefined) {
					return;
				}
				compiler = loadedCompiler;
			}
			const program = await compiler.compile(programCtxWithTimeout, [
				{
					filename: 'main',
					content: model.getValue()
				}
			]);
			await program.run(programCtxWithTimeout);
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

	let descriptionDialogElement: HTMLDialogElement;
	let describedLanguage = $state(defaultLang);
	let Description = $derived(DESCRIPTIONS[describedLanguage]);
</script>

<div class="flex h-screen flex-col overflow-hidden">
	<EditorProvider>
		<Editor width={innerWidth.current!} height={innerHeight.current! - panelHeight} />
		<Panel bind:height={panelHeight} maxHeight={innerHeight.current!}>
			<div class="flex flex-wrap items-center gap-1 p-0.5">
				<RunButton {status} onClick={handleRun} />
				<Tabs>
					<Tab tab={EditorPanelTab.Output} />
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
					<li>
						<a target="_blank" href="https://github.com/x0k/ppp">
							<LucideGithub />
							<span class="font-[sans-serif]">GitHub</span>
						</a>
					</li>
				</Dropdown>
				<PanelToggle bind:panelHeight maxPanelHeight={innerHeight.current!} />
			</div>
			<div class="flex grow flex-col overflow-hidden">
				<TerminalTab width={innerWidth.current!} height={panelHeight} class="mt-4 ml-4 grow" />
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
	</EditorProvider>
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
