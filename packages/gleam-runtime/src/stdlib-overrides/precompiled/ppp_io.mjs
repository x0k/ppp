import { Error, Ok } from './gleam.mjs';

const STDIN_BRIDGE = Symbol.for('ppp.gleam.stdin');

export function read_line() {
	const readLine = globalThis[STDIN_BRIDGE];
	if (typeof readLine !== 'function') {
		return new Error(undefined);
	}
	const line = readLine();
	return line === null ? new Error(undefined) : new Ok(line);
}
