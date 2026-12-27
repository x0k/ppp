<script lang="ts">
	import type { RuntimeDownloadConfirmation } from '#lib/runtime/runtime-loading.svelte.ts';
	import { formatApproximateDownloadSize } from '#lib/runtime/runtime-download.ts';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		confirmation: RuntimeDownloadConfirmation | null;
		onContinue: () => void;
		onCancel: () => void;
	}

	const { confirmation, onContinue, onCancel }: Props = $props();
</script>

<svelte:window
	onkeydown={(event) => {
		if (confirmation && event.key === 'Escape') {
			event.preventDefault();
			onCancel();
		}
	}}
/>

{#if confirmation}
	<dialog open class="modal">
		<div class="modal-box max-w-md">
			<h3 class="text-lg font-bold">{m.runtime_download_confirmation_title()}</h3>
			<p class="py-4">
				{m.runtime_download_confirmation_message({
					size: formatApproximateDownloadSize(confirmation.approximateBytes)
				})}
			</p>
			<div class="modal-action">
				<button type="button" class="btn" onclick={onCancel}>
					{m.runtime_download_confirmation_cancel()}
				</button>
				<button type="button" class="btn btn-primary" onclick={onContinue}>
					{m.runtime_download_confirmation_continue()}
				</button>
			</div>
		</div>
	</dialog>
{/if}
