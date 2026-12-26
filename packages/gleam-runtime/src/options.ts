import * as v from 'valibot';

export const optionsSchema = v.strictObject({
	warnings: v.optional(v.boolean(), true),
	debugPanics: v.optional(v.boolean(), false)
});

export type GleamOptions = v.InferOutput<typeof optionsSchema>;
