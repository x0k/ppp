import type { Reader } from 'libs/io';
import { patch } from 'libs/patcher';

const GLEAM_STDIN_BRIDGE = Symbol.for('ppp.gleam.stdin');

export interface GleamStdinReader {
	prepareForNewRun(): void;
	readLine(): string | null;
}

export class GleamStdin implements GleamStdinReader {
	private buffer = '';
	private decoder = new TextDecoder();
	private eof = false;
	private skipNextEmpty = false;

	constructor(private readonly reader: Reader) {}

	prepareForNewRun() {
		this.buffer = '';
		this.decoder = new TextDecoder();
		this.eof = false;
	}

	readLine(): string | null {
		for (;;) {
			const index = this.buffer.indexOf('\n');
			if (index !== -1) {
				const line = this.buffer.slice(0, index);
				this.buffer = this.buffer.slice(index + 1);
				// Line input mode emits an empty chunk immediately after each line.
				this.skipNextEmpty = true;
				return line;
			}
			if (!this.fill()) {
				if (this.buffer.length > 0) {
					const line = this.buffer;
					this.buffer = '';
					return line;
				}
				return null;
			}
		}
	}

	private fill(): boolean {
		if (this.eof) {
			return false;
		}
		for (;;) {
			const chunk = this.reader.read();
			if (!chunk || chunk.length === 0) {
				if (this.skipNextEmpty) {
					this.skipNextEmpty = false;
					continue;
				}
				this.eof = true;
				this.buffer += this.decoder.decode();
				return this.buffer.length > 0;
			}
			this.skipNextEmpty = false;
			this.buffer += this.decoder.decode(chunk, { stream: true });
			return true;
		}
	}
}

export async function withGleamStdin<T>(
	stdin: GleamStdinReader,
	run: () => T | Promise<T>
): Promise<T> {
	stdin.prepareForNewRun();
	using _ = patch(globalThis as unknown as Record<symbol, unknown>, GLEAM_STDIN_BRIDGE, () =>
		stdin.readLine()
	);
	return await run();
}
