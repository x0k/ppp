import BrowserFS from 'browserfs';
import type ZipFS from 'browserfs/dist/node/backend/ZipFS';
import type { ZipTOC } from 'browserfs/dist/node/backend/ZipFS';
import Doppio from 'doppiojvm';

const fs = BrowserFS.BFSRequire('fs');
const path = BrowserFS.BFSRequire('path');
const { TriState } = Doppio.VM.Enums;
const ZipFSBackend = BrowserFS.FileSystem.ZipFS;

interface ClasspathJarInternals {
	_fs: { initialize(rootFS: ZipFS): void };
	_jarRead: Doppio.VM.Enums.TriState;
	_path: string;
	loadJar(cb: (error?: Error) => void): void;
}

// Every JVM boot re-initializes its bootstrap classpath, which parses the
// central directory of every JDK jar again. Cache the parsed zip index per
// path so only the first JVM pays that cost. The jars are immutable for the
// lifetime of the page.
const tocCache = new Map<string, ZipTOC>();

export function installClasspathCache(): void {
	const proto = Doppio.VM.ClassFile.AbstractClasspathJar
		.prototype as unknown as ClasspathJarInternals;

	proto.loadJar = function (cb) {
		if (this._jarRead === TriState.TRUE) {
			queueMicrotask(() => cb());
			return;
		}

		fs.readFile(this._path, (error, data) => {
			if (error) {
				this._jarRead = TriState.FALSE;
				cb(error);
				return;
			}

			const initialize = (index: ZipTOC) => {
				try {
					this._fs.initialize(new ZipFSBackend(index, path.basename(this._path), false));
					this._jarRead = TriState.TRUE;
					cb();
				} catch (error) {
					this._jarRead = TriState.FALSE;
					cb(error as Error);
				}
			};

			try {
				const cached = tocCache.get(this._path);
				if (cached) {
					queueMicrotask(() => initialize(cached));
				} else {
					ZipFSBackend.computeIndex(
						data!,
						(index) => {
							tocCache.set(this._path, index);
							initialize(index);
						},
						false
					);
				}
			} catch (error) {
				this._jarRead = TriState.FALSE;
				cb(error as Error);
			}
		});
	};
}
