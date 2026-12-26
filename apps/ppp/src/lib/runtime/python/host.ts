import { createPythonHost } from 'python-runtime';

const indexUrl = new URL(
	`${import.meta.env.BASE_URL.replace(/\/$/, '')}/assets/pyodide/`,
	globalThis.location.origin
).toString();

export const pythonHost = createPythonHost({ indexUrl });
