function luaString(value: string): string {
	let result = '"';
	for (const character of value) {
		const code = character.codePointAt(0)!;
		if (character === '\\') {
			result += '\\\\';
		} else if (character === '"') {
			result += '\\"';
		} else if (character === '\n') {
			result += '\\n';
		} else if (character === '\r') {
			result += '\\r';
		} else if (character === '\t') {
			result += '\\t';
		} else if (code < 0x20 || code === 0x7f) {
			result += `\\${code.toString().padStart(3, '0')}`;
		} else {
			result += character;
		}
	}
	return `${result}"`;
}

function luaValue(value: unknown): string {
	if (value === null) {
		return 'nil';
	}
	if (typeof value === 'string') {
		return luaString(value);
	}
	if (typeof value === 'number' || typeof value === 'boolean') {
		return String(value);
	}
	if (Array.isArray(value)) {
		return `{ ${value.map(luaValue).join(', ')} }`;
	}
	if (typeof value === 'object') {
		const entries = Object.entries(value).map(
			([key, item]) => `[${luaString(key)}] = ${luaValue(item)}`
		);
		return `{ ${entries.join(', ')} }`;
	}
	throw new TypeError(`Unsupported Lua test argument: ${typeof value}`);
}

/**
 * Builds a Lua snippet that passes JSON-like arguments to the target function
 * and returns its result. Arguments are emitted as Lua literals so the snippet
 * does not depend on standard libraries or a JSON decoder.
 */
export function createLuaTestHarnessCall(functionName: string, args: unknown[]): string {
	const normalizedArgs = JSON.parse(JSON.stringify(args)) as unknown[];
	const argumentTable = luaValue(normalizedArgs);
	const callArguments = normalizedArgs.map((_, index) => `_ppp_arguments[${index + 1}]`).join(', ');
	return `local _ppp_arguments = ${argumentTable}\nreturn ${functionName}(${callArguments})`;
}
