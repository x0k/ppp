import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	CanceledError,
	createContext,
	createRecoverableContext,
	inContext,
	withCancel,
	withTimeout,
	type Context
} from './context.js';

function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (error: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

describe('context', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('invokes cancel handlers when the context is canceled', () => {
		const [ctx, cancel] = withCancel(createContext());
		const action = vi.fn();
		ctx.onCancel(action);
		expect(action).not.toHaveBeenCalled();
		cancel();
		expect(ctx.signal.aborted).toBe(true);
		expect(action).toHaveBeenCalledTimes(1);
	});

	it('does not invoke disposed cancel handlers', () => {
		const [ctx, cancel] = withCancel(createContext());
		const action = vi.fn();
		const disposable = ctx.onCancel(action);
		disposable[Symbol.dispose]();
		cancel();
		expect(action).not.toHaveBeenCalled();
	});

	it('invokes callback immediately for already canceled contexts', () => {
		const [ctx, cancel] = withCancel(createContext());
		cancel();
		const action = vi.fn();
		const disposable = ctx.onCancel(action);
		expect(action).toHaveBeenCalledTimes(1);
		expect(() => disposable[Symbol.dispose]()).not.toThrow();
	});

	it('cancels derived contexts when the parent is canceled', () => {
		const [parent, cancelParent] = withCancel(createContext());
		const [child, cancelChild] = withCancel(parent);
		const sibling = withCancel(parent)[0];

		cancelChild();
		expect(child.signal.aborted).toBe(true);
		expect(parent.signal.aborted).toBe(false);
		expect(sibling.signal.aborted).toBe(false);

		cancelParent();
		expect(parent.signal.aborted).toBe(true);
		expect(sibling.signal.aborted).toBe(true);
	});

	it('times out a context without canceling its parent', async () => {
		const parent = createContext();
		const timed = withTimeout(parent, 5);
		expect(timed.signal.aborted).toBe(false);
		await vi.waitFor(() => expect(timed.signal.aborted).toBe(true));
		expect(parent.signal.aborted).toBe(false);
	});

	it('resolves inContext when the promise resolves first', async () => {
		const ctx = createContext();
		await expect(inContext(ctx, Promise.resolve('ok'))).resolves.toBe('ok');
	});

	it('rejects inContext for an already canceled context', async () => {
		const [ctx, cancel] = withCancel(createContext());
		cancel();
		await expect(inContext(ctx, Promise.resolve('ok'))).rejects.toBeInstanceOf(CanceledError);
	});

	it('rejects inContext when the context is canceled while pending', async () => {
		const [ctx, cancel] = withCancel(createContext());
		const pending = deferred<string>();
		const result = inContext(ctx, pending.promise);
		cancel();
		await expect(result).rejects.toBeInstanceOf(CanceledError);
		pending.resolve('too late');
		await Promise.resolve();
	});

	it('propagates promise rejections from inContext', async () => {
		const ctx = createContext();
		const error = new Error('failure');
		await expect(inContext(ctx, Promise.reject(error))).rejects.toBe(error);
	});

	it('recovers a context after cancellation', () => {
		const recoverable = createRecoverableContext(() => withCancel(createContext()));
		const firstRef = recoverable.ref;
		const firstCancel = recoverable.cancel;

		firstCancel();
		expect(firstRef.signal.aborted).toBe(true);
		expect(recoverable.ref).not.toBe(firstRef);
		expect(recoverable.ref.signal.aborted).toBe(false);
		expect(recoverable.cancel).not.toBe(firstCancel);

		const secondRef = recoverable.ref;
		recoverable.cancel();
		expect(secondRef.signal.aborted).toBe(true);
		expect(recoverable.ref).not.toBe(secondRef);
		expect(recoverable.ref.signal.aborted).toBe(false);
	});

	it('stops recovering after disposal', () => {
		const recoverable = createRecoverableContext(() => withCancel(createContext()));
		recoverable[Symbol.dispose]();
		const currentRef: Context = recoverable.ref;
		recoverable.cancel();
		expect(currentRef.signal.aborted).toBe(true);
		expect(recoverable.ref).toBe(currentRef);
	});
});
