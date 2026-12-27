import * as v from 'valibot';

export const optionsSchema = v.strictObject({
	openStandardLibs: v.optional(v.boolean(), true),
	enableProxy: v.optional(v.boolean(), true),
	traceAllocations: v.optional(v.boolean(), false),
	functionTimeout: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 0)
});

export type LuaOptions = v.InferOutput<typeof optionsSchema>;
