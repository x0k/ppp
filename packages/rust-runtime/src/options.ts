import * as v from 'valibot';

export const optionsSchema = v.strictObject({
	ignoreLeaks: v.optional(v.boolean(), true),
	permissiveProvenance: v.optional(v.boolean(), true),
	alignmentCheck: v.optional(v.boolean(), false),
	dataRaceDetector: v.optional(v.boolean(), false),
	stackedBorrows: v.optional(v.boolean(), false),
	validation: v.optional(v.boolean(), false)
});

export type RustOptions = v.InferOutput<typeof optionsSchema>;
