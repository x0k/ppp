import * as v from 'valibot';

export const optionsSchema = v.strictObject({
	enableAssertions: v.optional(v.boolean(), false),
	enableSystemAssertions: v.optional(v.boolean(), false),
	intMode: v.optional(v.boolean(), false)
});

export type JavaOptions = v.InferOutput<typeof optionsSchema>;
