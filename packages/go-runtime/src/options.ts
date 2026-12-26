import * as v from 'valibot';

export const optionsSchema = v.strictObject({
	budget: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 0),
	maxMemoryMb: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 0)
});

export type GoOptions = v.InferOutput<typeof optionsSchema>;
